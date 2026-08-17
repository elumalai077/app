import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  AccessibilityInfo,
} from 'react-native';
import PropTypes from 'prop-types';

import colors from '../styles/colors';
import spacing from '../styles/spacing';

// Fallback semantic colors in case the shared color module doesn't define them yet.
// Prefer adding `success` / `error` / `onAccent` to styles/colors.js and removing these.
const SEMANTIC = {
  success: colors.success || '#28A745',
  successBg: colors.successBg || 'rgba(40,167,69,0.12)',
  error: colors.error || '#D93025',
  errorBg: colors.errorBg || 'rgba(217,48,37,0.12)',
  onAccent: colors.onAccent || '#FFFFFF',
};

/**
 * A single answer option button. Memoized so selecting an answer only
 * re-renders the affected option, not the whole question set.
 */
const QuizOption = React.memo(function QuizOption({
  option,
  isSelected,
  isCorrect,
  isWrongChoice,
  disabled,
  onPress,
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected: isSelected, disabled }}
      accessibilityLabel={option}
      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
      style={[
        styles.optionButton,
        isSelected && styles.optionSelected,
        isCorrect && styles.optionCorrect,
        isWrongChoice && styles.optionWrong,
      ]}
    >
      <Text
        style={[
          styles.optionText,
          (isSelected || isCorrect || isWrongChoice) && styles.optionTextSelected,
        ]}
      >
        {option}
      </Text>
    </TouchableOpacity>
  );
});

QuizOption.propTypes = {
  option: PropTypes.string.isRequired,
  isSelected: PropTypes.bool,
  isCorrect: PropTypes.bool,
  isWrongChoice: PropTypes.bool,
  disabled: PropTypes.bool,
  onPress: PropTypes.func.isRequired,
};

/**
 * A single quiz question "page" within the horizontal pager.
 */
const QuizPage = React.memo(function QuizPage({
  question,
  index,
  width,
  selectedOption,
  submitted,
  onChoose,
}) {
  const options = Array.isArray(question.options) ? question.options : [];

  return (
    <View style={[styles.page, { width: width || '100%' }]}>
      <Text style={styles.questionLabel}>
        Q{index + 1}. {question.question}
      </Text>

      {options.length === 0 ? (
        <Text style={styles.emptyOptionsText}>No options available for this question.</Text>
      ) : (
        <View accessibilityRole="radiogroup">
          {options.map((option) => {
            const isSelected = selectedOption === option;
            const isCorrect = submitted && option === question.correctAnswer;
            const isWrongChoice = submitted && isSelected && option !== question.correctAnswer;

            return (
              <QuizOption
                key={option}
                option={option}
                isSelected={isSelected}
                isCorrect={isCorrect}
                isWrongChoice={isWrongChoice}
                disabled={submitted}
                onPress={() => onChoose(question.id, option)}
              />
            );
          })}
        </View>
      )}

      {submitted && !!question.explanation && (
        <Text style={styles.explanationText}>{question.explanation}</Text>
      )}
    </View>
  );
});

QuizPage.propTypes = {
  question: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    question: PropTypes.string.isRequired,
    options: PropTypes.arrayOf(PropTypes.string),
    correctAnswer: PropTypes.string,
    explanation: PropTypes.string,
  }).isRequired,
  index: PropTypes.number.isRequired,
  width: PropTypes.number,
  selectedOption: PropTypes.string,
  submitted: PropTypes.bool,
  onChoose: PropTypes.func.isRequired,
};

/**
 * Final "results" page appended to the pager after submission. Shows the
 * overall score, a per-question right/wrong breakdown, and a Retry button.
 */
const ResultsPage = React.memo(function ResultsPage({
  width,
  score,
  total,
  questions,
  answers,
}) {
  const percent = total > 0 ? Math.round((score / total) * 100) : 0;

  return (
    <View style={[styles.page, styles.resultsPage, { width: width || '100%' }]}>
      <Text style={styles.resultsHeadline}>
        {percent >= 80 ? '🎉 Nice work!' : percent >= 50 ? '👍 Good effort!' : '📚 Keep practicing!'}
      </Text>
      <Text style={styles.resultsScore}>
        {score}/{total} correct ({percent}%)
      </Text>

      <ScrollView style={styles.resultsList} showsVerticalScrollIndicator={false}>
        {questions.map((question, index) => {
          const userAnswer = answers[question.id];
          const isCorrect = userAnswer === question.correctAnswer;

          return (
            <View key={question.id} style={styles.resultsRow}>
              <View
                style={[
                  styles.resultsIcon,
                  isCorrect ? styles.resultsIconCorrect : styles.resultsIconWrong,
                ]}
              >
                <Text style={styles.resultsIconText}>{isCorrect ? '✓' : '✕'}</Text>
              </View>
              <View style={styles.resultsRowText}>
                <Text style={styles.resultsQuestionText} numberOfLines={2}>
                  Q{index + 1}. {question.question}
                </Text>
                {!isCorrect && (
                  <Text style={styles.resultsAnswerText}>
                    Correct answer: {question.correctAnswer}
                  </Text>
                )}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
});

ResultsPage.propTypes = {
  width: PropTypes.number,
  score: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  questions: PropTypes.array.isRequired,
  answers: PropTypes.object.isRequired,
};

const PostQuiz = ({ title, questions }) => {
  const safeQuestions = useMemo(
    () => (Array.isArray(questions) ? questions.filter((q) => q && q.id != null) : []),
    [questions]
  );

  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);
  const scrollRef = useRef(null);

  // Total pages = one per question, plus a results page once submitted.
  const pageCount = safeQuestions.length + (submitted ? 1 : 0);

  // Keep activeIndex in range if the question list changes size at runtime.
  useEffect(() => {
    setActiveIndex((prev) => {
      if (pageCount === 0) return 0;
      return Math.min(prev, pageCount - 1);
    });
  }, [pageCount]);

  // Reset local state if the underlying question set changes identity
  // (e.g. navigating to a different post's quiz while this screen stays mounted).
  const questionIdsKey = useMemo(() => safeQuestions.map((q) => q.id).join('|'), [safeQuestions]);
  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
    setActiveIndex(0);
    scrollRef.current?.scrollTo({ x: 0, animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionIdsKey]);

  const answeredCount = useMemo(() => Object.keys(answers).length, [answers]);

  const score = useMemo(
    () =>
      safeQuestions.reduce(
        (sum, question) => sum + (answers[question.id] === question.correctAnswer ? 1 : 0),
        0
      ),
    [answers, safeQuestions]
  );

  const allAnswered = safeQuestions.length > 0 && answeredCount >= safeQuestions.length;

  const handleChoose = useCallback(
    (questionId, option) => {
      if (submitted) return;
      setAnswers((prev) => ({ ...prev, [questionId]: option }));
    },
    [submitted]
  );

  const handleSubmit = useCallback(() => {
    if (!allAnswered || submitted) return;
    setSubmitted(true);
    AccessibilityInfo.announceForAccessibility?.(
      `Quiz submitted. You scored ${score} out of ${safeQuestions.length}.`
    );
    // Advance to the results page (appended after the last question) once
    // it has mounted in the pager.
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ x: containerWidth * safeQuestions.length, animated: true });
      setActiveIndex(safeQuestions.length);
    });
  }, [allAnswered, submitted, score, safeQuestions.length, containerWidth]);

  const handleRetry = useCallback(() => {
    setAnswers({});
    setSubmitted(false);
    setActiveIndex(0);
    scrollRef.current?.scrollTo({ x: 0, animated: true });
  }, []);

  const goToPage = useCallback(
    (index) => {
      if (!containerWidth || pageCount === 0) return;
      const clamped = Math.max(0, Math.min(index, pageCount - 1));
      scrollRef.current?.scrollTo({ x: clamped * containerWidth, animated: true });
      setActiveIndex(clamped);
    },
    [containerWidth, pageCount]
  );

  const handlePrev = useCallback(() => goToPage(activeIndex - 1), [goToPage, activeIndex]);
  const handleNext = useCallback(() => goToPage(activeIndex + 1), [goToPage, activeIndex]);

  const handleLayout = useCallback(
    (event) => {
      const width = event.nativeEvent.layout.width;
      if (width && width !== containerWidth) {
        setContainerWidth(width);
      }
    },
    [containerWidth]
  );

  const handleMomentumScrollEnd = useCallback(
    (event) => {
      if (!containerWidth) return;
      const rawIndex = event.nativeEvent.contentOffset.x / containerWidth;
      const nextIndex = Math.round(rawIndex);
      setActiveIndex(Math.max(0, Math.min(nextIndex, pageCount - 1)));
    },
    [containerWidth, pageCount]
  );

  if (safeQuestions.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>{title || 'Quiz'}</Text>
        <Text style={styles.emptyStateText}>This quiz doesn't have any questions yet.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title || 'Quiz'}</Text>
      {pageCount > 1 && (
        <Text style={styles.swipeHint}>Swipe ← → to next question</Text>
      )}

      {/* This wrapper has no horizontal padding of its own, so the width it
          reports via onLayout matches the ScrollView's real visible/scrollable
          width. Measuring on the padded outer container instead (as before)
          under-reports the true page width, which causes the paging snap
          offset to drift further off with every swipe. */}
      <View style={styles.pagerWrapper} onLayout={handleLayout}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          scrollEventThrottle={16}
        >
          {safeQuestions.map((question, index) => (
            <QuizPage
              key={question.id}
              question={question}
              index={index}
              width={containerWidth}
              selectedOption={answers[question.id]}
              submitted={submitted}
              onChoose={handleChoose}
            />
          ))}

          {submitted && (
            <ResultsPage
              width={containerWidth}
              score={score}
              total={safeQuestions.length}
              questions={safeQuestions}
              answers={answers}
              onRetry={handleRetry}
            />
          )}
        </ScrollView>

        {/* Instagram-style circular prev/next arrows, overlaid on the pager */}
        {pageCount > 1 && activeIndex > 0 && (
          <TouchableOpacity
            onPress={handlePrev}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Previous question"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.pagerArrow, styles.pagerArrowLeft]}
          >
            <Text style={styles.pagerArrowText}>‹</Text>
          </TouchableOpacity>
        )}

        {pageCount > 1 && activeIndex < pageCount - 1 && (
          <TouchableOpacity
            onPress={handleNext}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Next question"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.pagerArrow, styles.pagerArrowRight]}
          >
            <Text style={styles.pagerArrowText}>›</Text>
          </TouchableOpacity>
        )}
      </View>

      {pageCount > 1 && (
        <View style={styles.pageIndicatorContainer} accessibilityElementsHidden importantForAccessibility="no">
          {safeQuestions.map((question, index) => (
            <View
              key={question.id}
              style={[styles.pageIndicator, index === activeIndex && styles.pageIndicatorActive]}
            />
          ))}
          {submitted && (
            <View
              key="results"
              style={[
                styles.pageIndicator,
                styles.pageIndicatorResults,
                activeIndex === safeQuestions.length && styles.pageIndicatorActive,
              ]}
            />
          )}
        </View>
      )}

      <View style={styles.footer}>
        <Text style={styles.progressText} accessibilityLiveRegion="polite">
          {submitted
            ? `Score ${score}/${safeQuestions.length}`
            : `${answeredCount}/${safeQuestions.length} answered`}
        </Text>

        {submitted ? (
          <TouchableOpacity
            onPress={handleRetry}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Retry quiz"
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={handleSubmit}
            activeOpacity={allAnswered ? 0.8 : 1}
            disabled={!allAnswered}
            accessibilityRole="button"
            accessibilityLabel="Submit quiz"
            accessibilityState={{ disabled: !allAnswered }}
            style={[styles.submitButton, !allAnswered && styles.submitButtonDisabled]}
          >
            <Text style={styles.submitButtonText}>Submit</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

PostQuiz.propTypes = {
  title: PropTypes.string,
  questions: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      question: PropTypes.string.isRequired,
      options: PropTypes.arrayOf(PropTypes.string),
      correctAnswer: PropTypes.string,
      explanation: PropTypes.string,
    })
  ),
};

PostQuiz.defaultProps = {
  title: 'Quiz',
  questions: [],
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.lg,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  swipeHint: {
    fontSize: 10,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  emptyStateText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  emptyOptionsText: {
    fontSize: 15,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
  pagerWrapper: {
    width: '100%',
    position: 'relative',
  },
  pagerArrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -16,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
    zIndex: 2,
  },
  pagerArrowLeft: {
    left: 6,
  },
  pagerArrowRight: {
    right: 6,
  },
  pagerArrowText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 22,
    marginTop: -1,
  },
  page: {
    paddingRight: spacing.lg,
  },
  questionLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  optionButton: {
    borderRadius: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.background,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  optionSelected: {
    borderColor: colors.accent,
    backgroundColor: 'rgba(79,110,247,0.08)',
  },
  optionCorrect: {
    borderColor: SEMANTIC.success,
    backgroundColor: SEMANTIC.successBg,
  },
  optionWrong: {
    borderColor: SEMANTIC.error,
    backgroundColor: SEMANTIC.errorBg,
  },
  optionText: {
    fontSize: 16,
    color: colors.textPrimary,
  },
  optionTextSelected: {
    color: colors.accent,
    fontWeight: '700',
  },
  explanationText: {
    marginTop: spacing.xs,
    fontSize: 13,
    color: colors.textSecondary,
  },

  // ---- Results page ----
  resultsPage: {
    paddingRight: spacing.lg,
  },
  resultsHeadline: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  resultsScore: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  resultsList: {
    maxHeight: 220,
    marginBottom: spacing.md,
  },
  resultsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  resultsIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
    marginTop: 1,
  },
  resultsIconCorrect: {
    backgroundColor: SEMANTIC.successBg,
  },
  resultsIconWrong: {
    backgroundColor: SEMANTIC.errorBg,
  },
  resultsIconText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  resultsRowText: {
    flex: 1,
  },
  resultsQuestionText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  resultsAnswerText: {
    fontSize: 12.5,
    color: SEMANTIC.success,
    marginTop: 2,
  },
  resultsRetryButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: spacing.cardRadius,
    backgroundColor: colors.accent,
  },

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  progressText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  pageIndicatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  pageIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
    marginRight: spacing.xs,
  },
  pageIndicatorResults: {
    backgroundColor: colors.border,
  },
  pageIndicatorActive: {
    backgroundColor: colors.accent,
  },
  submitButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: spacing.cardRadius,
    backgroundColor: colors.accent,
  },
  submitButtonDisabled: {
    backgroundColor: colors.placeholder,
  },
  submitButtonText: {
    color: SEMANTIC.onAccent,
    fontWeight: '700',
  },
  retryButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: spacing.cardRadius,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.accent,
    backgroundColor: 'transparent',
  },
  retryButtonText: {
    color: colors.accent,
    fontWeight: '700',
  },
});

export default React.memo(PostQuiz);