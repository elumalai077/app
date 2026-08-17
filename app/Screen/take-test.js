import React, { useReducer, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Text,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Alert,
  ActivityIndicator,
  FlatList,
  Vibration,
  Dimensions,
  AppState,
  BackHandler,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import styles from '../styles/take-test';
import { apiCall } from '../../services/api';

const { width: screenWidth } = Dimensions.get('window');

// -------------------------------- Constants ---------------------------------
const COLORS = {
  bg: '#F5F6FA',
  card: '#FFFFFF',
  text: '#1A1D29',
  subtext: '#6B7280',
  border: '#E9EAF0',
  primary: '#4F46E5',
  success: '#16A34A',
  danger: '#DC2626',
  warning: '#F59E0B',
};

const API_BASE = 'https://vwto9mh9h9.execute-api.ap-south-1.amazonaws.com/dev';
const ACTIVE_TEST_KEY = '@active_mock_test';
const ACCESS_TOKEN_KEY = 'accessToken';

const AUTOSAVE_DEBOUNCE_MS = 800;
const FETCH_TIMEOUT_MS = 15000;
const FETCH_MAX_RETRIES = 2;

// -------------------------------- Helpers -----------------------------------
function safeVibrate(ms) {
  try { Vibration.vibrate(ms); } catch (_) { /* no-op */ }
}

// Rich text rendering (unchanged)
const RICH_TEXT_PATTERN = /(\*\*(.+?)\*\*)|_(.+?)_|~(.+?)~|\^(.+?)\^/g;
const SUPERSCRIPT_MAP = { 0:'⁰',1:'¹',2:'²',3:'³',4:'⁴',5:'⁵',6:'⁶',7:'⁷',8:'⁸',9:'⁹','+':'⁺','-':'⁻','=':'⁼','(':'⁽',')':'⁾',n:'ⁿ',i:'ⁱ' };
const SUBSCRIPT_MAP = { 0:'₀',1:'₁',2:'₂',3:'₃',4:'₄',5:'₅',6:'₆',7:'₇',8:'₈',9:'₉','+':'₊','-':'₋','=':'₌','(':'₍',')':'₎',a:'ₐ',e:'ₑ',o:'ₒ',x:'ₓ',h:'ₕ',k:'ₖ',l:'ₗ',m:'ₘ',n:'ₙ',p:'ₚ',s:'ₛ',t:'ₜ' };
function toUnicodeScript(str, map) {
  let allMapped = true;
  const converted = String(str).split('').map(ch => {
    const glyph = map[ch] ?? map[ch.toLowerCase()];
    if (glyph === undefined) { allMapped = false; return ch; }
    return glyph;
  }).join('');
  return { converted, allMapped };
}
function parseRichSegments(rawText) {
  const str = String(rawText ?? '');
  if (!str) return [{ type: 'text', content: '' }];
  if (!/[*_~^]/.test(str)) return [{ type: 'text', content: str }];
  const segments = [];
  let lastIndex = 0, match;
  RICH_TEXT_PATTERN.lastIndex = 0;
  while ((match = RICH_TEXT_PATTERN.exec(str)) !== null) {
    if (match.index > lastIndex) segments.push({ type: 'text', content: str.slice(lastIndex, match.index) });
    if (match[1] !== undefined) segments.push({ type: 'bold', content: match[2] });
    else if (match[3] !== undefined) segments.push({ type: 'italic', content: match[4] });
    else if (match[5] !== undefined) segments.push({ type: 'sub', content: match[6] });
    else if (match[7] !== undefined) segments.push({ type: 'sup', content: match[8] });
    lastIndex = RICH_TEXT_PATTERN.lastIndex;
  }
  if (lastIndex < str.length) segments.push({ type: 'text', content: str.slice(lastIndex) });
  return segments.length > 0 ? segments : [{ type: 'text', content: str }];
}

const RichText = React.memo(({ text, style, boldStyle, italicStyle, subStyle, supStyle, numberOfLines }) => {
  const segments = useMemo(() => parseRichSegments(text), [text]);
  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {segments.map((seg, i) => {
        switch (seg.type) {
          case 'bold': return <Text key={i} style={[styles.richBold, boldStyle]}>{seg.content}</Text>;
          case 'italic': return <Text key={i} style={[styles.richItalic, italicStyle]}>{seg.content}</Text>;
          case 'sub': {
            const { converted, allMapped } = toUnicodeScript(seg.content, SUBSCRIPT_MAP);
            return allMapped ? <Text key={i} style={subStyle}>{converted}</Text>
                             : <Text key={i} style={[styles.richSub, subStyle]}>{seg.content}</Text>;
          }
          case 'sup': {
            const { converted, allMapped } = toUnicodeScript(seg.content, SUPERSCRIPT_MAP);
            return allMapped ? <Text key={i} style={supStyle}>{converted}</Text>
                             : <Text key={i} style={[styles.richSup, supStyle]}>{seg.content}</Text>;
          }
          default: return <Text key={i}>{seg.content}</Text>;
        }
      })}
    </Text>
  );
});

function stripLabelPrefix(text) {
  return String(text ?? '').trim().replace(/^[A-Za-z][A-Za-z0-9 _/]{0,30}\s*[:\-–]\s*/, '').trim();
}
function parsePair(raw) {
  const [left, right] = String(raw ?? '').split('|');
  return { left: stripLabelPrefix(left), right: stripLabelPrefix(right) };
}
function normalizeQuestion(raw, fallbackTestId) {
  const q = {
    id: `${raw.testId ?? fallbackTestId ?? 'test'}-q${raw.questionNumber}`,
    questionNumber: raw.questionNumber,
    type: raw.questionType,
    question: stripLabelPrefix(raw.question),
    topic: raw.topic ?? '',
    options: Array.isArray(raw.options) ? raw.options : [],
    correctOptionIndex: raw.correctOptionIndex !== undefined ? raw.correctOptionIndex : null,
  };
  if (raw.questionType === 'ASSERTION_REASON') {
    q.assertion = stripLabelPrefix(raw.assertion);
    q.reason = stripLabelPrefix(raw.reason);
  }
  if (raw.questionType === 'MATCHING' && Array.isArray(raw.pairs)) {
    q.pairs = raw.pairs.map(parsePair);
  }
  return q;
}

function formatTime(seconds) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

function optionIndexToLetter(index) {
  return String.fromCharCode(65 + index);
}

// -------------------------------- API Calls ---------------------------------
async function fetchTestData(testId, { signal } = {}) {
  const data = await apiCall(
    `${API_BASE}/questions/${testId}`,
    {
      method: "GET",
      signal,
    }
  );

  if (!data || data.success !== true) {
    throw new Error("Unexpected response");
  }

  const testDetails = data.testDetails || {};

  const questions = (data.questions || [])
    .slice()
    .sort(
      (a, b) =>
        (a.questionNumber ?? 0) - (b.questionNumber ?? 0)
    )
    .map((q) => normalizeQuestion(q, testId));

  return {
    testDetails,
    questions,
  };
}
async function fetchTestDataWithRetry(testId, attempt = 0) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const result = await fetchTestData(testId, { signal: controller.signal });
    clearTimeout(timeoutId);
    return result;
  } catch (err) {
    clearTimeout(timeoutId);
    if (attempt < FETCH_MAX_RETRIES) return fetchTestDataWithRetry(testId, attempt + 1);
    throw err;
  }
}

async function submitTest(testId, answers) {
  try {
    const data = await apiCall(
      `${API_BASE}/App_SubmitMockTest`,
      {
        method: "POST",
        body: JSON.stringify({
          testId,
          answers,
        }),
      }
    );

    return {
      conflict: false,
      data,
    };
  } catch (error) {
    // apiCall doesn't expose the response body/status
    // for 409 in its current implementation.
    throw error;
  }
}
// -------------------------------- Storage -----------------------------------
async function getActiveTest() {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_TEST_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
async function setActiveTest(data) {
  await AsyncStorage.setItem(ACTIVE_TEST_KEY, JSON.stringify(data));
}
async function clearActiveTest() {
  await AsyncStorage.removeItem(ACTIVE_TEST_KEY);
}

// -------------------------------- Reducer -----------------------------------
const initialState = {
  status: 'loading', // 'loading' | 'active' | 'submitting' | 'done' | 'review' | 'error'
  questions: [],
  currentIndex: 0,
  answers: [], // array of number (optionIndex) or null
  startedAt: null,
  maxDuration: 0,
  timeRemaining: 0,
  error: null,
  testSummary: null,
  testDetails: null,
  submissionData: null,
};

function testReducer(state, action) {
  switch (action.type) {
    case 'QUESTIONS_LOADED':
      return {
        ...state,
        status: 'active',
        questions: action.questions,
        answers: action.answers,
        startedAt: action.startedAt,
        maxDuration: action.maxDuration,
        currentIndex: action.currentIndex ?? 0,
        timeRemaining: Math.max(0, Math.round((action.startedAt + action.maxDuration * 60 * 1000 - Date.now()) / 1000)),
        testDetails: action.testDetails,
      };
    case 'LOAD_FAILED':
      return { ...state, status: 'error', error: action.error };
    case 'ANSWER_QUESTION':
      const newAnswers = [...state.answers];
      newAnswers[action.index] = action.optionIndex;
      return { ...state, answers: newAnswers };
    case 'GO_TO_QUESTION': {
      const idx = Math.min(Math.max(0, action.index), state.questions.length - 1);
      return { ...state, currentIndex: idx };
    }
    case 'TICK':
      return { ...state, timeRemaining: Math.max(0, action.timeRemaining) };
    case 'SUBMIT_TEST':
      return { ...state, status: 'submitting' };
    case 'SUBMIT_DONE':
      return { ...state, status: 'done', testSummary: action.summary, submissionData: action.submissionData };
    case 'ENTER_REVIEW':
      return { ...state, status: 'review' };
    default:
      return state;
  }
}

// -------------------------------- Components --------------------------------
const OptionRow = React.memo(({
  label,
  text,
  isSelected,
  isCorrect = false,
  showCorrect = false,
  disabled,
  onPress,
}) => {
  let rowStyle = [styles.option];
  let textStyle = [styles.optionText];

  if (showCorrect) {
    if (isCorrect) {
      rowStyle.push(styles.optionCorrect);
      textStyle.push(styles.optionTextCorrect);
    } else if (isSelected && !isCorrect) {
      rowStyle.push(styles.optionWrong);
      textStyle.push(styles.optionTextWrong);
    } else if (isSelected) {
      rowStyle.push(styles.selectedOption);
      textStyle.push(styles.selectedOptionText);
    }
  } else {
    if (isSelected) {
      rowStyle.push(styles.selectedOption);
      textStyle.push(styles.selectedOptionText);
    }
  }

  return (
    <TouchableOpacity style={rowStyle} onPress={onPress} disabled={disabled} activeOpacity={0.7}>
      <View style={[styles.optionLetter, isSelected && styles.optionLetterSelected]}>
        <Text style={[styles.optionLetterText, isSelected && styles.optionLetterSelected]}>
          {label}
        </Text>
      </View>
      <RichText text={text} style={textStyle} />
      {showCorrect && isCorrect && <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />}
      {showCorrect && isSelected && !isCorrect && <Ionicons name="close-circle" size={20} color={COLORS.danger} />}
      {!showCorrect && isSelected && <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />}
    </TouchableOpacity>
  );
});

const AssertionReasonBlock = React.memo(({ assertion, reason }) => (
  <View style={styles.arBlock}>
    <Text style={styles.arTitle}>Assertion (A):</Text>
    <RichText text={assertion} style={styles.arLine} />
    <Text style={styles.arTitle}>Reason (R):</Text>
    <RichText text={reason} style={styles.arLine} />
  </View>
));

const MatchingTable = React.memo(({ pairs }) => (
  <View style={styles.matchTable}>
    {pairs.map((pair, i) => (
      <View key={i} style={styles.matchRow}>
        <View style={styles.matchCell}>
          <Text style={styles.matchIndex}>{i + 1}.</Text>
          <RichText text={pair.left} style={styles.matchText} />
        </View>
        <Ionicons name="arrow-forward" size={14} color={COLORS.subtext} />
        <View style={styles.matchCell}>
          <Text style={styles.matchIndex}>{String.fromCharCode(65 + i)}.</Text>
          <RichText text={pair.right} style={styles.matchText} />
        </View>
      </View>
    ))}
  </View>
));

const QuestionCard = React.memo(({
  question,
  index,
  selectedOption,
  correctOptionIndex = null,
  onOptionSelect,
  locked,
  reviewMode = false,
}) => {
  const isMcq = question.type !== 'ASSERTION_REASON' && question.type !== 'MATCHING';

  return (
    <View style={styles.questionCard}>
      <View style={styles.questionHeader}>
        <View style={styles.questionNumberBadge}>
          <Text style={styles.questionNumberText}>{index + 1}</Text>
        </View>
        <View style={styles.questionMeta}>
          {!!question.topic && <RichText text={question.topic} style={styles.questionTopic} />}
        </View>
        {reviewMode && correctOptionIndex !== null && selectedOption !== null && (
          <View style={styles.resultIndicator}>
            <Ionicons
              name={selectedOption === correctOptionIndex ? 'checkmark-circle' : 'close-circle'}
              size={20}
              color={selectedOption === correctOptionIndex ? COLORS.success : COLORS.danger}
            />
          </View>
        )}
      </View>

      {question.type === 'ASSERTION_REASON' && (
        <AssertionReasonBlock assertion={question.assertion} reason={question.reason} />
      )}
      {question.type === 'MATCHING' && question.pairs?.length > 0 && (
        <MatchingTable pairs={question.pairs} />
      )}

      <RichText text={question.question} style={styles.questionText} />

      <View style={styles.optionsContainer}>
        {question.options.map((option, optIdx) => {
          const isSelected = selectedOption === optIdx;
          const isCorrect = reviewMode && correctOptionIndex === optIdx;
          const showCorrect = reviewMode && correctOptionIndex !== null;
          return (
            <OptionRow
              key={optIdx}
              label={String.fromCharCode(65 + optIdx)}
              text={option}
              isSelected={isSelected}
              isCorrect={isCorrect}
              showCorrect={showCorrect}
              disabled={locked || reviewMode}
              onPress={() => onOptionSelect(optIdx)}
            />
          );
        })}
      </View>
    </View>
  );
});

// -------------------------------- Main Screen --------------------------------
export default function TakeTestScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams();
  const { Testid: testId } = params;

  const [state, dispatch] = useReducer(testReducer, initialState);
  const {
    status,
    questions,
    currentIndex,
    answers,
    startedAt,
    maxDuration,
    timeRemaining,
    testSummary,
    error,
    testDetails,
    submissionData,
  } = state;

  const [viewMode, setViewMode] = React.useState('list');
  const [filter, setFilter] = React.useState('all');
  const [filteredIndex, setFilteredIndex] = React.useState(0);
  const [isInfoExpanded, setIsInfoExpanded] = React.useState(false);

  const flatListRef = useRef(null);
  const verticalListRef = useRef(null);
  const saveTimeoutRef = useRef(null);
  const submittedRef = useRef(false);
  const [conflict, setConflict] = React.useState(false);

  // Filtering
  const filteredIndices = useMemo(() => {
    const indices = [];
    for (let i = 0; i < questions.length; i++) {
      const isAnswered = answers[i] !== undefined && answers[i] !== null;
      if (filter === 'all') indices.push(i);
      else if (filter === 'answered' && isAnswered) indices.push(i);
      else if (filter === 'unanswered' && !isAnswered) indices.push(i);
    }
    return indices;
  }, [questions, answers, filter]);
  const filteredCount = filteredIndices.length;

  useEffect(() => {
    if (filteredIndex >= filteredCount) setFilteredIndex(Math.max(0, filteredCount - 1));
  }, [filteredCount, filteredIndex]);

  const currentGlobalIndex = filteredIndices[filteredIndex] ?? 0;

  useEffect(() => {
    if (currentGlobalIndex !== currentIndex) {
      dispatch({ type: 'GO_TO_QUESTION', index: currentGlobalIndex });
    }
  }, [currentGlobalIndex]);

  const goToFilteredIndex = useCallback((idx) => {
    if (idx < 0 || idx >= filteredCount) return;
    setFilteredIndex(idx);
    if (viewMode === 'swipe') {
      flatListRef.current?.scrollToIndex({ index: idx, animated: true });
    } else {
      verticalListRef.current?.scrollToIndex({ index: idx, animated: true });
    }
  }, [filteredCount, viewMode]);

  const handleFilterChange = (newFilter) => {
    setFilter(newFilter);
    setFilteredIndex(0);
    if (viewMode === 'swipe') {
      flatListRef.current?.scrollToIndex({ index: 0, animated: true });
    } else {
      verticalListRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
  };

  // -------------------------------- Load / Resume Logic --------------------------------
  const loadTest = useCallback(async (activeData = null) => {
    try {
      const { testDetails, questions } = await fetchTestDataWithRetry(testId);
      const maxDurationMinutes = testDetails.maxDuration || 0;
      let startedAtMs, answersArray, currentIndexResume = 0;

      if (activeData) {
        startedAtMs = activeData.startedAt;
        answersArray = activeData.answers.map(ans => {
          if (ans === null || ans === undefined) return null;
          const idx = ans.charCodeAt(0) - 65;
          return (idx >= 0 && idx < 26) ? idx : null;
        });
        currentIndexResume = activeData.currentIndex || 0;
        while (answersArray.length < questions.length) answersArray.push(null);
        answersArray = answersArray.slice(0, questions.length);
      } else {
        startedAtMs = Date.now();
        answersArray = new Array(questions.length).fill(null);
        await setActiveTest({
          testId,
          startedAt: startedAtMs,
          maxDuration: maxDurationMinutes,
          answers: answersArray,
          currentIndex: 0,
        });
      }

      dispatch({
        type: 'QUESTIONS_LOADED',
        questions,
        answers: answersArray,
        startedAt: startedAtMs,
        maxDuration: maxDurationMinutes,
        currentIndex: currentIndexResume,
        testDetails,
      });
    } catch (err) {
      dispatch({ type: 'LOAD_FAILED', error: err });
    }
  }, [testId]);

  // Check for active test conflicts on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const active = await getActiveTest();
      if (cancelled) return;

      if (active) {
        const endTime = active.startedAt + active.maxDuration * 60 * 1000;
        if (Date.now() > endTime) {
          await clearActiveTest();
          loadTest();
        } else if (active.testId === testId) {
          loadTest(active);
        } else {
          setConflict(true);
          Alert.alert(
            'Active Test',
            'You are already working on another test.',
            [
              { text: 'Cancel', style: 'cancel', onPress: () => router.back() },
              {
                text: 'Continue Previous Test',
                onPress: () => {
                  router.replace({
                    pathname: 'Screen/take-test',
                    params: { Testid: active.testId },
                  });
                },
              },
            ],
            { cancelable: false }
          );
        }
      } else {
        loadTest();
      }
    })();
    return () => { cancelled = true; };
  }, [testId, loadTest, router]);

  // -------------------------------- Timer ------------------------------------
  const recomputeRemaining = useCallback(() => {
    if (!startedAt || !maxDuration) return;
    const end = startedAt + maxDuration * 60 * 1000;
    const remaining = Math.max(0, Math.round((end - Date.now()) / 1000));
    dispatch({ type: 'TICK', timeRemaining: remaining });
  }, [startedAt, maxDuration]);

  useEffect(() => {
    if (status !== 'active' || !startedAt || !maxDuration) return;
    recomputeRemaining();
    const id = setInterval(recomputeRemaining, 1000);
    return () => clearInterval(id);
  }, [status, startedAt, maxDuration, recomputeRemaining]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active' && status === 'active') recomputeRemaining();
    });
    return () => sub.remove();
  }, [status, recomputeRemaining]);

  // Auto-submit on timer expiry
  useEffect(() => {
    if (timeRemaining === 0 && status === 'active' && !submittedRef.current) {
      submittedRef.current = true;
      Alert.alert("Time's Up!", 'Your test will be submitted now.', [
        { text: 'OK', onPress: handleSubmit },
      ]);
    }
  }, [timeRemaining, status]);

  // -------------------------------- Persistence ------------------------------
  const saveActiveTest = useCallback(async () => {
    if (status !== 'active' || !startedAt || !maxDuration) return;
    const answersLetters = answers.map(ans => (ans !== null ? optionIndexToLetter(ans) : null));
    await setActiveTest({
      testId,
      startedAt,
      maxDuration,
      answers: answersLetters,
      currentIndex,
    });
  }, [status, startedAt, maxDuration, answers, currentIndex, testId]);

  useEffect(() => {
    if (status !== 'active') return;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveActiveTest();
    }, AUTOSAVE_DEBOUNCE_MS);
    return () => clearTimeout(saveTimeoutRef.current);
  }, [answers, currentIndex, status, saveActiveTest]);

  // Android back button
  useEffect(() => {
    if (status !== 'active') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      confirmQuit();
      return true;
    });
    return () => sub.remove();
  }, [status]);

  const confirmQuit = useCallback(() => {
    Alert.alert(
      'Quit Test?',
      'Do you want to keep your progress for later, or clear it and start fresh next time?',
      [
        { text: 'Keep Progress', style: 'cancel', onPress: () => router.back() },
        {
          text: 'Quit & Clear',
          style: 'destructive',
          onPress: async () => {
            await clearActiveTest();
            router.back();
          },
        },
      ]
    );
  }, [router]);

  // -------------------------------- Answer & Submit --------------------------
  const handleOptionSelect = useCallback((index, optionIndex) => {
    safeVibrate(10);
    const currentAnswer = answers[index];
    const newAnswer = (currentAnswer === optionIndex) ? null : optionIndex;
    dispatch({ type: 'ANSWER_QUESTION', index, optionIndex: newAnswer });
  }, [answers]);

  // UPDATED handleSubmit – now extracts detailed stats from response
  const handleSubmit = useCallback(async () => {
    if (submittedRef.current && status === 'submitting') return;
    submittedRef.current = true;
    dispatch({ type: 'SUBMIT_TEST' });

    try {
      const answersForSubmit = answers.map(ans => (ans !== null ? optionIndexToLetter(ans) : null));
      const result = await submitTest(testId, answersForSubmit);

      let responseData = result.data;
      let isConflict = result.conflict || false;

      // Build summary from response
      const summary = {
        totalQuestions: questions.length,
        answered: answers.filter(a => a !== null).length,
        skipped: questions.length - answers.filter(a => a !== null).length,
        timeTaken: Math.round((Date.now() - startedAt) / 1000),
        date: new Date().toISOString(),
        // Extract marks from response
        markGet: responseData.result?.markGet ?? 0,
        percentage: responseData.result?.percentage ?? 0,
        totalMark: responseData.result?.totalMark ?? 0,
        correctCount: responseData.result?.correctCount ?? 0,
        wrongCount: responseData.result?.wrongCount ?? 0,
        unansweredCount: responseData.result?.unansweredCount ?? 0,
      };

      // If the response doesn't include correctCount etc., compute from correctAnswers if available
      if (responseData.correctAnswers && !responseData.result?.correctCount) {
        const correctLetters = responseData.correctAnswers;
        let correct = 0, wrong = 0, unanswered = 0;
        answers.forEach((ans, idx) => {
          if (ans === null) {
            unanswered++;
            return;
          }
          const letter = optionIndexToLetter(ans);
          if (correctLetters[idx] && letter.toUpperCase() === correctLetters[idx].toUpperCase()) {
            correct++;
          } else {
            wrong++;
          }
        });
        summary.correctCount = correct;
        summary.wrongCount = wrong;
        summary.unansweredCount = unanswered;
      }

      // Store submission data for review
      await clearActiveTest();
      dispatch({
        type: 'SUBMIT_DONE',
        summary,
        submissionData: responseData,
      });
    } catch (err) {
      Alert.alert('Submission Failed', err.message || 'Please try again.');
      submittedRef.current = false;
      router.replace({ pathname: 'Screen/take-test', params: { Testid: testId } });
    }
  }, [answers, testId, questions.length, startedAt, status, router]);

  const handleSubmitPress = useCallback(() => {
    const totalAnswered = answers.filter(a => a !== null).length;
    Alert.alert(
      'Submit Test?',
      `You've answered ${totalAnswered} out of ${questions.length} questions. This can't be undone.`,
      [
        { text: 'Keep Reviewing', style: 'cancel' },
        { text: 'Submit', style: 'destructive', onPress: handleSubmit },
      ]
    );
  }, [answers, questions.length, handleSubmit]);

  const toggleViewMode = useCallback(() => {
    setViewMode(prev => (prev === 'swipe' ? 'list' : 'swipe'));
    setTimeout(() => {
      if (viewMode === 'swipe' && flatListRef.current) {
        flatListRef.current.scrollToIndex({ index: filteredIndex, animated: false });
      } else if (viewMode === 'list' && verticalListRef.current) {
        verticalListRef.current.scrollToIndex({ index: filteredIndex, animated: false });
      }
    }, 50);
  }, [filteredIndex, viewMode]);

  const handleReview = useCallback(() => dispatch({ type: 'ENTER_REVIEW' }), []);
  const handleRetryLoad = useCallback(() => {
    router.replace({ pathname: 'Screen/take-test', params: { Testid: testId } });
  }, [testId, router]);

  // Viewability for vertical scroll
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;
  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems.length > 0 && viewableItems[0].index != null) {
      setFilteredIndex(viewableItems[0].index);
    }
  }).current;

  // ======================== RENDER DONE (Analysis) ========================
  if (status === 'done' && testSummary) {
    const {
      totalQuestions,
      answered,
      skipped,
      markGet,
      percentage,
      totalMark,
      correctCount = 0,
      wrongCount = 0,
      unansweredCount = 0,
    } = testSummary;

    const correct = correctCount || (answered - wrongCount);
    const wrong = wrongCount || (answered - correctCount);
    const unanswered = unansweredCount || (totalQuestions - answered);

    return (
      <SafeAreaView style={styles.screen}>
        <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />
        <ScrollView style={styles.resultsScroll} contentContainerStyle={styles.resultsContainer}>
          <View style={styles.resultsHeader}>
            <Ionicons name="checkmark-done-circle" size={50} color={COLORS.success} />
            <Text style={styles.resultsTitle}>Test Submitted</Text>
            <Text style={styles.resultsSubtitle}>
              Here’s your performance summary.
            </Text>
          </View>

          {/* Score Card */}
          <View style={styles.scoreCard}>
            <View style={styles.scoreRow}>
              <Text style={styles.scoreLabel}>Marks Obtained</Text>
              <Text style={styles.scoreValue}>{markGet.toFixed(2)}</Text>
            </View>
            <View style={styles.scoreRow}>
              <Text style={styles.scoreLabel}>Total Marks</Text>
              <Text style={styles.scoreValue}>{totalMark}</Text>
            </View>
            <View style={styles.scoreRow}>
              <Text style={styles.scoreLabel}>Percentage</Text>
              <Text style={[styles.scoreValue, { color: percentage >= 60 ? COLORS.success : COLORS.danger }]}>
                {percentage.toFixed(2)}%
              </Text>
            </View>
            {/* Progress bar */}
            <View style={styles.progressBarContainer}>
              <View style={[styles.progressBar, { width: `${Math.min(percentage, 100)}%` }]} />
            </View>
          </View>

          {/* Stats Grid */}
          <View style={styles.statsGrid}>
            <View style={styles.statsItem}>
              <Text style={[styles.statsValue, { color: COLORS.success }]}>{correct}</Text>
              <Text style={styles.statsLabel}>Correct</Text>
            </View>
            <View style={styles.statsItem}>
              <Text style={[styles.statsValue, { color: COLORS.danger }]}>{wrong}</Text>
              <Text style={styles.statsLabel}>Wrong</Text>
            </View>
            <View style={styles.statsItem}>
              <Text style={[styles.statsValue, { color: COLORS.subtext }]}>{unanswered}</Text>
              <Text style={styles.statsLabel}>Unanswered</Text>
            </View>
            <View style={styles.statsItem}>
              <Text style={[styles.statsValue, { color: COLORS.text }]}>{totalQuestions}</Text>
              <Text style={styles.statsLabel}>Total</Text>
            </View>
          </View>

          {/* Actions */}
          <View style={styles.resultsActions}>
            <TouchableOpacity
              style={[styles.resultButton, { backgroundColor: COLORS.primary, flex: 1 }]}
              onPress={handleReview}
            >
              <Ionicons name="eye-outline" size={20} color="#FFF" />
              <Text style={styles.resultButtonText}>Review Answers</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.resultButton, { backgroundColor: COLORS.border, flex: 1 }]}
              onPress={() => router.back()}
            >
              <Ionicons name="home-outline" size={20} color={COLORS.text} />
              <Text style={[styles.resultButtonText, { color: COLORS.text }]}>Home</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ======================== REVIEW MODE ========================
  if (status === 'review') {
    // Get correct answers from submissionData
    const correctAnswersFromData = submissionData?.correctAnswers || [];
    const correctIndicesFromData = correctAnswersFromData.map(letter => {
      if (typeof letter === 'string' && letter.length === 1) {
        const idx = letter.charCodeAt(0) - 65;
        return (idx >= 0 && idx < 26) ? idx : null;
      }
      return null;
    });

    const correctIndices = questions.map((q, i) => {
      if (correctIndicesFromData[i] !== undefined) return correctIndicesFromData[i];
      return q.correctOptionIndex !== undefined ? q.correctOptionIndex : null;
    });

    return (
      <SafeAreaView style={styles.screen}>
        <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerButton}>
            <Ionicons name="arrow-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Review Answers</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>
        <FlatList
          data={questions}
          renderItem={({ item, index }) => {
            const selected = answers[index] ?? null;
            const correct = correctIndices[index] ?? null;
            return (
              <View style={styles.listItem}>
                <QuestionCard
                  question={item}
                  index={index}
                  selectedOption={selected}
                  correctOptionIndex={correct}
                  onOptionSelect={() => {}}
                  locked
                  reviewMode
                />
              </View>
            );
          }}
          keyExtractor={(item, index) => String(index)}
          contentContainerStyle={styles.reviewListContent}
        />
      </SafeAreaView>
    );
  }

  // ======================== LOADING / ERROR STATES ========================
  if (status === 'loading') {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading test…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (status === 'error') {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.loadingContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={COLORS.danger} />
          <Text style={styles.loadingText}>Could not load test.</Text>
          {!!error?.message && <Text style={styles.errorDetail}>{error.message}</Text>}
          <View style={styles.resultsActions}>
            <TouchableOpacity
              style={[styles.resultButton, { backgroundColor: COLORS.primary, flex: 1 }]}
              onPress={handleRetryLoad}
            >
              <Text style={styles.resultButtonText}>Retry</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.resultButton, { backgroundColor: COLORS.border, flex: 1 }]}
              onPress={() => router.back()}
            >
              <Text style={[styles.resultButtonText, { color: COLORS.text }]}>Go Back</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ======================== ACTIVE TEST UI ========================
  const totalAnswered = answers.filter(a => a !== null).length;
  const isSubmitting = status === 'submitting';

  const renderQuestionItem = ({ item: globalIdx }) => {
    const q = questions[globalIdx];
    return (
      <View style={viewMode === 'swipe' ? [styles.flatlistItem, { width: screenWidth }] : styles.listItem}>
        <QuestionCard
          question={q}
          index={globalIdx}
          selectedOption={answers[globalIdx] ?? null}
          onOptionSelect={(optionIndex) => handleOptionSelect(globalIdx, optionIndex)}
          locked={isSubmitting}
          reviewMode={false}
        />
      </View>
    );
  };

  const totalPossibleMarks = testDetails
    ? (testDetails.totalQuestions ?? 0) * (testDetails.positiveMarks ?? 0)
    : 0;

  if (filteredCount === 0) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.header}>
          <View style={styles.headerLeftGroup}>
            <TouchableOpacity onPress={confirmQuit} style={styles.headerIconBtn}>
              <Ionicons name="close" size={22} color={COLORS.text} />
            </TouchableOpacity>
          </View>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle} numberOfLines={1}>No questions</Text>
          </View>
          <View style={styles.headerRightGroup}>
            <View style={styles.timerPill}>
              <Ionicons name="timer-outline" size={16} color={COLORS.primary} />
              <Text style={styles.timerTextCompact}>{formatTime(timeRemaining)}</Text>
            </View>
          </View>
        </View>
        <View style={styles.filterContainer}>
          {['all', 'answered', 'unanswered'].map(f => (
            <TouchableOpacity
              key={f}
              style={[styles.filterButton, filter === f && styles.filterButtonActive]}
              onPress={() => handleFilterChange(f)}
            >
              <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
          <Text style={styles.filterCount}>0 shown</Text>
        </View>
        <View style={styles.emptyContainer}>
          <Ionicons name="search-outline" size={48} color={COLORS.subtext} />
          <Text style={styles.emptyText}>No questions match this filter</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />
      {isSubmitting && (
        <View style={styles.submittingOverlay} pointerEvents="auto">
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Submitting…</Text>
        </View>
      )}

      <View style={styles.header}>
        <View style={styles.headerLeftGroup}>
          <TouchableOpacity onPress={confirmQuit} style={styles.headerIconBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close" size={22} color={COLORS.text} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setIsInfoExpanded(prev => !prev)}
            style={styles.headerIconBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons
              name={isInfoExpanded ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={COLORS.primary}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {filteredCount > 0 ? `${filteredIndex + 1} of ${filteredCount}` : 'No questions'}
          </Text>
          <Text style={styles.headerSubtitleCompact} numberOfLines={1}>
            {totalAnswered} answered • {questions.length - totalAnswered} left
          </Text>
        </View>

        <View style={styles.headerRightGroup}>
          <TouchableOpacity onPress={toggleViewMode} style={styles.headerIconBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons
              name={viewMode === 'swipe' ? 'list-outline' : 'swap-horizontal-outline'}
              size={19}
              color={COLORS.primary}
            />
          </TouchableOpacity>
          <View style={styles.timerPill}>
            <Ionicons
              name="timer-outline"
              size={15}
              color={timeRemaining < 300 ? COLORS.danger : COLORS.primary}
            />
            <Text style={[styles.timerTextCompact, { color: timeRemaining < 300 ? COLORS.danger : COLORS.text }]}>
              {formatTime(timeRemaining)}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.submitPill, isSubmitting && styles.submitButtonDisabled]}
            onPress={handleSubmitPress}
            disabled={isSubmitting}
            activeOpacity={0.85}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          >
            <Text style={styles.submitPillText}>Submit</Text>
            {totalAnswered < questions.length && (
              <View style={styles.submitPillBadge}>
                <Text style={styles.submitPillBadgeText}>{questions.length - totalAnswered}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {isInfoExpanded && testDetails && (
        <View style={styles.marksBar}>
          <View style={styles.marksItem}>
            <Text style={styles.marksLabel}>Positive</Text>
            <Text style={[styles.marksValue, { color: COLORS.success }]}>+{testDetails.positiveMarks ?? 0}</Text>
          </View>
          <View style={styles.marksDivider} />
          <View style={styles.marksItem}>
            <Text style={styles.marksLabel}>Negative</Text>
            <Text style={[styles.marksValue, { color: COLORS.danger }]}>-{testDetails.negativeMarks ?? 0}</Text>
          </View>
          <View style={styles.marksDivider} />
          <View style={styles.marksItem}>
            <Text style={styles.marksLabel}>Total Marks</Text>
            <Text style={styles.marksValue}>{totalPossibleMarks}</Text>
          </View>
        </View>
      )}

      <View style={styles.filterContainer}>
        {['all', 'answered', 'unanswered'].map(f => (
          <TouchableOpacity
            key={f}
            style={[styles.filterButton, filter === f && styles.filterButtonActive]}
            onPress={() => handleFilterChange(f)}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
        <Text style={styles.filterCount}>{filteredCount} shown</Text>
      </View>

      <View style={[styles.listArea, { flex: 1 }]}>
        {viewMode === 'swipe' ? (
          <FlatList
            key="swipe-flatlist"
            ref={flatListRef}
            data={filteredIndices}
            renderItem={renderQuestionItem}
            keyExtractor={(item) => String(item)}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(event) => {
              const offset = event.nativeEvent.contentOffset.x;
              const index = Math.round(offset / screenWidth);
              if (index !== filteredIndex && index >= 0 && index < filteredCount) {
                setFilteredIndex(index);
              }
            }}
            getItemLayout={(data, index) => ({
              length: screenWidth,
              offset: screenWidth * index,
              index,
            })}
            onScrollToIndexFailed={(info) => {
              setTimeout(() => {
                flatListRef.current?.scrollToIndex({ index: info.index, animated: false });
              }, 250);
            }}
            style={styles.flatlist}
            contentContainerStyle={styles.flatlistContent}
          />
        ) : (
          <FlatList
            key="vertical-flatlist"
            ref={verticalListRef}
            data={filteredIndices}
            renderItem={renderQuestionItem}
            keyExtractor={(item) => String(item)}
            showsVerticalScrollIndicator
            style={styles.verticalList}
            contentContainerStyle={[styles.verticalListContent, { paddingBottom: insets.bottom + 12 }]}
            viewabilityConfig={viewabilityConfig}
            onViewableItemsChanged={onViewableItemsChanged}
            onScrollToIndexFailed={(info) => {
              setTimeout(() => {
                verticalListRef.current?.scrollToOffset({
                  offset: info.averageItemLength * info.index,
                  animated: true,
                });
              }, 250);
            }}
          />
        )}

        {viewMode === 'swipe' && filteredIndex > 0 && (
          <TouchableOpacity
            style={[styles.arrowButton, styles.arrowLeft]}
            onPress={() => goToFilteredIndex(filteredIndex - 1)}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="chevron-back" size={22} color="#FFF" />
          </TouchableOpacity>
        )}
        {viewMode === 'swipe' && filteredIndex < filteredCount - 1 && (
          <TouchableOpacity
            style={[styles.arrowButton, styles.arrowRight]}
            onPress={() => goToFilteredIndex(filteredIndex + 1)}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="chevron-forward" size={22} color="#FFF" />
          </TouchableOpacity>
        )}

        {viewMode === 'swipe' && filteredCount > 1 && filteredCount <= 12 && (
          <View style={styles.dotsContainer} pointerEvents="none">
            {filteredIndices.map((_, i) => (
              <View key={i} style={[styles.dot, i === filteredIndex && styles.dotActive]} />
            ))}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}
 