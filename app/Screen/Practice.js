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
  BackHandler,
  View,
  StyleSheet,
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
const ACCESS_TOKEN_KEY = 'accessToken';

const FETCH_TIMEOUT_MS = 15000;
const FETCH_MAX_RETRIES = 2;

// Local styles for the immediate-feedback panel (without Next button)
const localStyles = StyleSheet.create({
  feedbackPanel: {
    marginTop: 14,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
  },
  feedbackCorrect: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  feedbackWrong: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  feedbackHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  feedbackHeaderText: {
    fontSize: 16,
    fontWeight: '700',
  },
  feedbackCorrectAnswer: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  feedbackExplanationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.06)',
  },
  feedbackExplanationText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.subtext,
  },
  studyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary + '15',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  studyBadgeText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
  },
  studyInfoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary + '10',
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginHorizontal: 16,
    marginVertical: 4,
    borderRadius: 10,
    gap: 8,
  },
  studyInfoText: {
    fontSize: 13,
    color: COLORS.subtext,
    flex: 1,
  },
});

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

function letterOrIndexToOptionIndex(correctAnswer) {
  if (typeof correctAnswer === 'number' && Number.isFinite(correctAnswer)) {
    return correctAnswer;
  }
  if (typeof correctAnswer === 'string' && correctAnswer.trim().length > 0) {
    const ch = correctAnswer.trim().toUpperCase().charCodeAt(0);
    const idx = ch - 65;
    if (idx >= 0 && idx < 26) return idx;
    const asNum = Number(correctAnswer.trim());
    if (Number.isFinite(asNum)) return asNum;
  }
  return null;
}

function normalizeQuestion(raw, fallbackTestId) {
  const q = {
    id: `${raw.testId ?? fallbackTestId ?? 'test'}-q${raw.questionNumber}`,
    questionNumber: raw.questionNumber,
    type: raw.questionType,
    question: stripLabelPrefix(raw.question),
    topic: raw.topic ?? '',
    options: Array.isArray(raw.options) ? raw.options : [],
    correctOptionIndex: raw.correctOptionIndex !== undefined && raw.correctOptionIndex !== null
      ? raw.correctOptionIndex
      : letterOrIndexToOptionIndex(raw.correctAnswer),
    explanation: raw.explanation ?? '',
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

function optionIndexToLetter(index) {
  return String.fromCharCode(65 + index);
}


async function fetchQuestions(testId, { signal } = {}) {
  const data = await apiCall(
    `${API_BASE}/questions/${encodeURIComponent(testId)}`,
    {
      method: 'GET',
      signal,
      headers: {
        Accept: 'application/json',
      },
    }
  );

  if (!data || data.success !== true) {
    throw new Error(
      data?.message || 'Unexpected response from server'
    );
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

async function fetchQuestionsWithRetry(testId, attempt = 0) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const result = await fetchQuestions(testId, { signal: controller.signal });
    clearTimeout(timeoutId);
    return result;
  } catch (err) {
    clearTimeout(timeoutId);
    if (attempt < FETCH_MAX_RETRIES) return fetchQuestionsWithRetry(testId, attempt + 1);
    throw err;
  }
}

// -------------------------------- Reducer -----------------------------------
const initialState = {
  status: 'loading', // 'loading' | 'active' | 'error'
  questions: [],
  currentIndex: 0,
  answers: [],        // array of option index (number) or null
  revealed: [],       // boolean per question – true after answering
  error: null,
  testDetails: null,
};

function studyReducer(state, action) {
  switch (action.type) {
    case 'QUESTIONS_LOADED':
      return {
        ...state,
        status: 'active',
        questions: action.questions,
        answers: new Array(action.questions.length).fill(null),
        revealed: new Array(action.questions.length).fill(false),
        testDetails: action.testDetails,
      };
    case 'LOAD_FAILED':
      return { ...state, status: 'error', error: action.error };
    case 'SELECT_ANSWER': {
      if (state.revealed[action.index]) return state; // already answered
      const newAnswers = [...state.answers];
      newAnswers[action.index] = action.optionIndex;
      const newRevealed = [...state.revealed];
      newRevealed[action.index] = true;
      return { ...state, answers: newAnswers, revealed: newRevealed };
    }
    case 'GO_TO_QUESTION': {
      const idx = Math.min(Math.max(0, action.index), state.questions.length - 1);
      return { ...state, currentIndex: idx };
    }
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

// QuestionCard – now without the Next button
const QuestionCard = React.memo(({
  question,
  index,
  selectedOption,
  correctOptionIndex = null,
  explanation = '',
  onOptionSelect,
  locked,
  revealed = false,
}) => {
  const isAnswerCorrect = selectedOption !== null && selectedOption !== undefined
    && correctOptionIndex !== null && selectedOption === correctOptionIndex;
  const correctOptionText = correctOptionIndex !== null && question.options[correctOptionIndex] !== undefined
    ? question.options[correctOptionIndex]
    : '';

  return (
    <View style={styles.questionCard}>
      <View style={styles.questionHeader}>
        <View style={styles.questionNumberBadge}>
          <Text style={styles.questionNumberText}>{index + 1}</Text>
        </View>
        <View style={styles.questionMeta}>
          {!!question.topic && <RichText text={question.topic} style={styles.questionTopic} />}
        </View>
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
          const isCorrect = revealed && correctOptionIndex === optIdx;
          return (
            <OptionRow
              key={optIdx}
              label={String.fromCharCode(65 + optIdx)}
              text={option}
              isSelected={isSelected}
              isCorrect={isCorrect}
              showCorrect={revealed}
              disabled={locked || revealed}
              onPress={() => onOptionSelect(optIdx)}
            />
          );
        })}
      </View>

      {/* Immediate feedback – without Next button */}
      {revealed && (
        <View
          style={[
            localStyles.feedbackPanel,
            isAnswerCorrect ? localStyles.feedbackCorrect : localStyles.feedbackWrong,
          ]}
        >
          <View style={localStyles.feedbackHeaderRow}>
            <Ionicons
              name={isAnswerCorrect ? 'checkmark-circle' : 'close-circle'}
              size={22}
              color={isAnswerCorrect ? COLORS.success : COLORS.danger}
            />
            <Text
              style={[
                localStyles.feedbackHeaderText,
                { color: isAnswerCorrect ? COLORS.success : COLORS.danger },
              ]}
            >
              {isAnswerCorrect ? 'Correct!' : 'Incorrect'}
            </Text>
          </View>

          {!isAnswerCorrect && !!correctOptionText && (
            <Text style={localStyles.feedbackCorrectAnswer}>
              Correct answer: {optionIndexToLetter(correctOptionIndex)}. {correctOptionText}
            </Text>
          )}

          {!!explanation && (
            <View style={localStyles.feedbackExplanationRow}>
              <Ionicons name="book-outline" size={16} color={COLORS.subtext} style={{ marginTop: 2 }} />
              <RichText text={explanation} style={localStyles.feedbackExplanationText} />
            </View>
          )}
        </View>
      )}
    </View>
  );
});

// -------------------------------- Main Screen --------------------------------
export default function PracticeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams();
  const { Testid: testId } = params;

  const [state, dispatch] = useReducer(studyReducer, initialState);
  const {
    status,
    questions,
    currentIndex,
    answers,
    revealed,
    error,
    testDetails,
  } = state;

  const [viewMode, setViewMode] = React.useState('list');
  const [filter, setFilter] = React.useState('all');
  const [filteredIndex, setFilteredIndex] = React.useState(0);

  const flatListRef = useRef(null);
  const verticalListRef = useRef(null);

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

  // Load questions
  const loadQuestions = useCallback(async () => {
    try {
      const { testDetails, questions } = await fetchQuestionsWithRetry(testId);
      dispatch({ type: 'QUESTIONS_LOADED', questions, testDetails });
    } catch (err) {
      dispatch({ type: 'LOAD_FAILED', error: err });
    }
  }, [testId]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  // Answer handler
  const handleOptionSelect = useCallback((index, optionIndex) => {
    if (revealed[index]) return;
    const question = questions[index];
    const isCorrect = question?.correctOptionIndex !== null
      && question?.correctOptionIndex !== undefined
      && optionIndex === question.correctOptionIndex;
    safeVibrate(isCorrect ? 15 : 40);
    dispatch({ type: 'SELECT_ANSWER', index, optionIndex });
  }, [questions, revealed]);

  // Toggle view mode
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

  // Render question item (no onNext prop)
  const renderQuestionItem = ({ item: globalIdx }) => {
    const q = questions[globalIdx];
    return (
      <View style={viewMode === 'swipe' ? [styles.flatlistItem, { width: screenWidth }] : styles.listItem}>
        <QuestionCard
          question={q}
          index={globalIdx}
          selectedOption={answers[globalIdx] ?? null}
          correctOptionIndex={q.correctOptionIndex}
          explanation={q.explanation}
          revealed={!!revealed[globalIdx]}
          onOptionSelect={(optionIndex) => handleOptionSelect(globalIdx, optionIndex)}
          locked={false}
        />
      </View>
    );
  };

  // ======================== LOADING / ERROR ========================
  if (status === 'loading') {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading practice questions…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (status === 'error') {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.loadingContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={COLORS.danger} />
          <Text style={styles.loadingText}>Could not load questions.</Text>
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

  // ======================== ACTIVE PRACTICE UI ========================
  const totalAnswered = answers.filter(a => a !== null).length;

  if (filteredCount === 0) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn}>
            <Ionicons name="close" size={22} color={COLORS.text} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle} numberOfLines={1}>No questions</Text>
          </View>
          <View style={{ width: 40 }} />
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

      <View style={styles.header}>
        <View style={styles.headerLeftGroup}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close" size={22} color={COLORS.text} />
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
          <View style={localStyles.studyBadge}>
            <Ionicons name="book-outline" size={16} color={COLORS.primary} />
            <Text style={localStyles.studyBadgeText}>Practice</Text>
          </View>
        </View>
      </View>

      {/* Study info bar */}
      <View style={localStyles.studyInfoBar}>
        <Ionicons name="bulb-outline" size={18} color={COLORS.primary} />
        <Text style={localStyles.studyInfoText}>
          Answer the question to see the explanation
        </Text>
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