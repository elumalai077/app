import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  StatusBar,
  Platform,
  ActivityIndicator,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';

import { apiCall } from '../../services/api';

// ✅ Provider + hook (adjust path as needed) — NOT a static `styles` import,
// since styles are computed responsively from window size.
import { ResponsiveStylesProvider, useStyles } from '../styles/responsiveStyles';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ---------- CONSTANTS ----------
const COLORS = {
  bg: '#F5F6FA',
  card: '#FFFFFF',
  text: '#1A1D29',
  subtext: '#6B7280',
  border: '#E9EAF0',
  primary: '#4F46E5',
  primaryDark: '#3730A3',
  completed: '#2563EB',
  completedBg: '#E8EFFE',
  gold: '#F59E0B',
  danger: '#DC2626',
  dangerBg: '#FDE9E9',
  start: '#16A34A',
  startBg: '#E7F8ED',
  revision: '#2563EB',
  revisionBg: '#E8EFFE',
  practice: '#F59E0B',
  practiceBg: '#FEF3E2',
  revision3: '#8B5CF6',
  revision3Bg: '#EDE9FE',
};

// Language-specific chip colours
const LANGUAGE_COLORS = {
  Hindi: { bg: '#FEF3C7', text: '#B45309' },
  English: { bg: '#DBEAFE', text: '#1E40AF' },
  Tamil: { bg: '#D1FAE5', text: '#065F46' },
  Telugu: { bg: '#FCE7F3', text: '#9D174D' },
  Kannada: { bg: '#E0E7FF', text: '#3730A3' },
  Bengali: { bg: '#FFEDD5', text: '#9A3412' },
  Marathi: { bg: '#F3E8FF', text: '#6B21A8' },
  Gujarati: { bg: '#FEF2F2', text: '#991B1B' },
  default: { bg: '#F3F4F6', text: '#4B5563' },
};

const MAX_RANKED_REVISIONS = 5;
const API_URL = 'https://vwto9mh9h9.execute-api.ap-south-1.amazonaws.com/dev/mock-test/e6b6ae0f-7f55-4cd3-aa24-9e4630f01e29';

const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'not_taken', label: 'Not Taken' },
  { key: 'taken', label: 'Taken' },
  { key: 'completed', label: 'Completed' },
];



async function fetchTests({ mockId } = {}) {
  console.log("mockId:", mockId);
  try {
    const data = await apiCall(API_URL, {
      method: 'POST',
      body: JSON.stringify({
        mockId,
      }),
    });

    const tests = Array.isArray(data?.tests)
      ? data.tests
      : [];

    const validatedTests = tests.map((test) => ({
      ...test,
      attempts: Array.isArray(test?.attempts)
        ? test.attempts
        : [],
    }));

    return {
      tests: validatedTests,
      summary: data?.summary || null,
      count:
        typeof data?.count === 'number'
          ? data.count
          : tests.length,
    };
  } catch (error) {
    

    if (error.message === 'SESSION_EXPIRED') {
      throw new Error('Session expired. Please log in again.');
    }

    throw new Error(
      `Failed to fetch tests: ${error.message}`
    );
  }
}

// ---------- HELPERS ----------
function getRelativeDate(ts) {
  if (!ts) return 'Not recorded';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return 'Not recorded';
  const now = new Date();
  const diffMs = now - d;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);
  const diffMonth = Math.floor(diffDay / 30);
  const diffYear = Math.floor(diffDay / 365);
  if (diffYear > 0) return `${diffYear} year${diffYear > 1 ? 's' : ''} ago`;
  if (diffMonth > 0) return `${diffMonth} month${diffMonth > 1 ? 's' : ''} ago`;
  if (diffDay > 0) return diffDay === 1 ? 'Yesterday' : `${diffDay} days ago`;
  if (diffHour > 0) return `${diffHour} hour${diffHour > 1 ? 's' : ''} ago`;
  if (diffMin > 0) return `${diffMin} minute${diffMin > 1 ? 's' : ''} ago`;
  return 'Just now';
}

function getLatestAttempt(test) {
  const attempts = test?.attempts || [];
  if (!attempts.length) return null;
  return attempts.reduce((latest, a) => (!latest || a.revision > latest.revision ? a : latest), null);
}

function getBestScore(test) {
  const attempts = test?.attempts || [];
  return attempts.length ? Math.max(...attempts.map((a) => a.score)) : null;
}

function getAttemptCount(test) {
  return test?.attempts?.length || 0;
}

function getCompletedRevisions(test) {
  const attempts = test?.attempts || [];
  const revisions = new Set(attempts.map(a => a.revision));
  let count = 0;
  for (let i = 1; i <= MAX_RANKED_REVISIONS; i++) {
    if (revisions.has(i)) count++;
    else break;
  }
  return count;
}

function isCompleted(test) {
  return getCompletedRevisions(test) >= MAX_RANKED_REVISIONS;
}

function getButtonInfo(test) {
  const completedRevisions = getCompletedRevisions(test);
  if (completedRevisions === 0) {
    return { variant: 'start', label: 'Start Test', icon: 'play-outline', action: 'start' };
  }
  if (completedRevisions < MAX_RANKED_REVISIONS) {
    const nextRevision = completedRevisions + 1;
    return { variant: 'revision', label: `Take Revision ${nextRevision}`, icon: 'refresh-outline', action: 'resume' };
  }
  return { variant: 'practice', label: 'Practice Test', icon: 'repeat-outline', action: 'resume' };
}

function findRangeForScore(graphData, score) {
  if (score == null || !graphData?.length) return null;
  for (const d of graphData) {
    const [lo, hi] = String(d.range).split('-').map(Number);
    if (!Number.isNaN(lo) && !Number.isNaN(hi) && score >= lo && score <= hi) return d.range;
  }
  return null;
}

function animateNext() {
  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
}

function round1(n) {
  return typeof n === 'number' ? Math.round(n * 10) / 10 : n;
}

// ---------- COMPONENTS ----------
// Every component below pulls styles from useStyles() rather than a
// module-level import, so each one re-renders with the correct layout
// when the window size / orientation changes.

function StatusBadge({ attempted, completed }) {
  const { styles } = useStyles();
  let bg = COLORS.startBg, color = COLORS.start, label = 'NOT STARTED', icon = 'sparkles-outline';
  if (attempted) {
    if (completed) {
      bg = COLORS.practiceBg; color = COLORS.practice; label = 'COMPLETED'; icon = 'checkmark-done-circle-outline';
    } else {
      bg = COLORS.revisionBg; color = COLORS.revision; label = 'IN PROGRESS'; icon = 'checkmark-circle-outline';
    }
  }
  return (
    <View style={[styles.statusPill, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={11} color={color} />
      <Text style={[styles.statusPillText, { color }]}>{label}</Text>
    </View>
  );
}

function ActionButton({ info, onPress, compact }) {
  const { styles } = useStyles();
  const bgMap = { start: COLORS.start, revision: COLORS.revision, practice: COLORS.practice };
  return (
    <TouchableOpacity
      style={[styles.primaryBtn, { backgroundColor: bgMap[info.variant] }, compact && styles.primaryBtnCompact]}
      onPress={onPress}
    >
      <Ionicons name={info.icon} size={15} color="#fff" />
      <Text style={styles.primaryBtnText}>{info.label}</Text>
    </TouchableOpacity>
  );
}

function SecondaryButton({ label, icon, onPress }) {
  const { styles } = useStyles();
  return (
    <TouchableOpacity style={styles.secondaryBtn} onPress={onPress}>
      <Ionicons name={icon} size={13} color={COLORS.primary} />
      <Text style={styles.secondaryBtnText}>{label}</Text>
    </TouchableOpacity>
  );
}

function PrevStat({ label, value }) {
  const { styles } = useStyles();
  return (
    <View style={styles.prevStat}>
      <Text style={styles.prevStatValue}>{value ?? '—'}</Text>
      <Text style={styles.prevStatLabel}>{label}</Text>
    </View>
  );
}

function MetaItem({ icon, label, value, color }) {
  const { styles } = useStyles();
  return (
    <View style={styles.metaItem}>
      <Ionicons name={icon} size={13} color={color || COLORS.primary} />
      <Text style={styles.metaValue} numberOfLines={1}>{value ?? '—'}</Text>
      <Text style={styles.metaLabel}>{label}</Text>
    </View>
  );
}

function AttemptHistory({ attempts, totalStudents }) {
  const { styles } = useStyles();
  if (!attempts?.length) return null;
  const sorted = [...attempts].sort((a, b) => b.revision - a.revision);
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={styles.sectionLabel}>Attempt History</Text>
      {sorted.map((a) => (
        <View key={a.revision} style={styles.historyRow}>
          <View style={styles.historyRevisionBadge}>
            <Text style={styles.historyRevisionText}>R{a.revision}</Text>
          </View>
          <Text style={styles.historyScore}>{a.score} pts</Text>
          <Text style={styles.historyRank} numberOfLines={1}>
            {a.rank != null ? `Rank #${a.rank} / ${totalStudents ?? '—'}` : 'Practice · Not ranked'}
          </Text>
          {a.topPerformer ? <Ionicons name="trophy" size={12} color={COLORS.gold} style={{ marginRight: 4 }} /> : null}
          <Text style={styles.historyDate}>{getRelativeDate(a.date)}</Text>
        </View>
      ))}
    </View>
  );
}

// ---------- SCORE DISTRIBUTION CHART (with multiple highlights) ----------
function ScoreDistributionChart({ graphData, highlightRanges = [], latestScore, totalMarks }) {
  const { styles } = useStyles();
  if (!graphData?.length) return null;

  const totalStudents = graphData.reduce((sum, d) => sum + (d.students || 0), 0);
  const maxStudents = Math.max(...graphData.map((d) => d.students), 1);

  const BAR_WIDTH = 36;
  const BAR_GAP = 6;
  const CHART_HEIGHT = 110;

  const highlightMap = new Map();
  const sorted = [...highlightRanges].sort((a, b) => (b.revision || 0) - (a.revision || 0));
  sorted.forEach(h => {
    if (!highlightMap.has(h.range)) {
      highlightMap.set(h.range, h.color);
    }
  });

  return (
    <View style={{ marginTop: 16 }}>
      <View style={styles.chartHeaderRow}>
        <Text style={styles.sectionLabel}>Score Distribution</Text>
        <Text style={styles.chartSubtitle}>{totalStudents.toLocaleString()} students</Text>
      </View>

      <View style={styles.chartCard}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.chartScrollContent, { paddingHorizontal: 8 }]}
        >
          {graphData.map((d, idx) => {
            const barHeight = Math.max(6, Math.round((d.students / maxStudents) * CHART_HEIGHT));
            const highlightColor = highlightMap.get(d.range) || null;
            const isHighlight = highlightColor !== null;
            const latestRange = latestScore != null ? findRangeForScore(graphData, latestScore) : null;
            const isLatest = latestRange === d.range;

            return (
              <View key={`${d.range}-${idx}`} style={[styles.chartBarCol, { width: BAR_WIDTH + BAR_GAP }]}>
                <Text style={[styles.chartBarValue, isHighlight && styles.chartBarValueActive]}>
                  {d.students}
                </Text>
                <View style={[styles.chartBarTrack, { height: CHART_HEIGHT }]}>
                  <View
                    style={[
                      styles.chartBar,
                      {
                        width: BAR_WIDTH,
                        height: barHeight,
                        backgroundColor: isHighlight ? highlightColor : COLORS.revisionBg,
                        borderColor: isHighlight ? highlightColor : COLORS.revision,
                      },
                    ]}
                  />
                </View>
                <Text
                  style={[styles.chartBarLabel, isHighlight && styles.chartBarLabelActive]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.6}
                >
                  {d.range}
                </Text>
                {isLatest && (
                  <View style={styles.chartYouBadge}>
                    <Text style={styles.chartYouBadgeText}>You</Text>
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>

        {latestScore != null && (
          <View style={styles.chartFootnote}>
            <View style={[styles.legendDot, { backgroundColor: COLORS.gold }]} />
            <Text style={styles.chartFootnoteText}>
              Your latest score: {latestScore}{totalMarks ? `/${totalMarks}` : ''}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

// ---------- TEST CARD ----------
function TestCard({ test, expanded, onToggle, onPrimaryAction, onReview, onPractice }) {
  const { styles } = useStyles();
  const attempts = test.attempts || [];
  const attemptCount = attempts.length;
  const attempted = test.attempted === true ? true : attempts.length > 0;

  const completed = isCompleted(test);
  const latestAttempt = getLatestAttempt(test);
  const bestScore = getBestScore(test);
  const btnInfo = getButtonInfo(test);
  const completedRevisions = getCompletedRevisions(test);

  const highlightRanges = useMemo(() => {
    const ranges = [];
    const revisionColors = {
      1: COLORS.revision,
      2: COLORS.practice,
      3: COLORS.revision3,
    };
    attempts.forEach(att => {
      const range = findRangeForScore(test?.graphData, att.score);
      if (range) {
        ranges.push({
          range,
          color: revisionColors[att.revision] || COLORS.gold,
          revision: att.revision,
        });
      }
    });
    return ranges;
  }, [attempts, test?.graphData]);

  const handleCardPress = () => {
    animateNext();
    onToggle(test.testId);
  };

  const getLanguageStyle = (lang) => {
    if (!lang) return null;
    const style = LANGUAGE_COLORS[lang] || LANGUAGE_COLORS.default;
    return { backgroundColor: style.bg, borderColor: style.text };
  };
  const getLanguageTextStyle = (lang) => {
    if (!lang) return null;
    const style = LANGUAGE_COLORS[lang] || LANGUAGE_COLORS.default;
    return { color: style.text };
  };

  const totalStudents = test.totalStudents ?? '—';

  return (
    <View style={styles.card}>
      <TouchableOpacity activeOpacity={0.8} onPress={handleCardPress}>
        <View style={styles.cardTopRow}>
          <StatusBadge attempted={attempted} completed={completed} />
        </View>

        <Text style={styles.cardTitle} numberOfLines={2}>{test.title || 'Untitled Test'}</Text>

        <View style={styles.subjectRow}>
          {test.subject ? <View style={styles.subjectChip}><Text style={styles.subjectChipText}>{test.subject}</Text></View> : null}
          {test.topic ? <View style={styles.subjectChip}><Text style={styles.subjectChipText}>{test.topic}</Text></View> : null}
          {test.language ? (
            <View style={[styles.subjectChip, getLanguageStyle(test.language)]}>
              <Text style={[styles.subjectChipText, getLanguageTextStyle(test.language)]}>{test.language}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.metaGrid}>
          <MetaItem icon="help-circle-outline" label="Questions" value={test.totalQuestions ?? test.questionCount} />
          <MetaItem icon="ribbon-outline" label="Total Marks" value={test.totalMarks} />
          <MetaItem icon="add-circle-outline" label="Per Q" value={`+${test.positiveMark ?? 0}`} color={COLORS.start} />
          <MetaItem icon="remove-circle-outline" label="Negative" value={`-${test.negativeMark ?? 0}`} color={COLORS.danger} />
        </View>

        {attempted && latestAttempt ? (
          <View style={styles.quickGlanceRow}>
            <View style={styles.quickGlanceItem}>
              <Text style={styles.quickGlanceValue}>{latestAttempt.score}/{test.totalMarks}</Text>
              <Text style={styles.quickGlanceLabel}>Latest score</Text>
            </View>
            <View style={styles.quickGlanceDivider} />
            <View style={styles.quickGlanceItem}>
              <Text style={styles.quickGlanceValue}>{latestAttempt.rank != null ? `#${latestAttempt.rank}` : '—'}</Text>
              <Text style={styles.quickGlanceLabel}>Rank</Text>
            </View>
            <View style={styles.quickGlanceDivider} />
            <View style={styles.quickGlanceItem}>
              <Text style={styles.quickGlanceValue}>{completedRevisions}/{MAX_RANKED_REVISIONS}</Text>
              <Text style={styles.quickGlanceLabel}>Revisions</Text>
            </View>
            <View style={styles.quickGlanceDivider} />
            <View style={styles.quickGlanceItem}>
              <Text style={styles.quickGlanceValue}>{totalStudents}</Text>
              <Text style={styles.quickGlanceLabel}>Students</Text>
            </View>
            <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={COLORS.subtext} style={{ marginLeft: 'auto' }} />
          </View>
        ) : (
          <View style={styles.quickGlanceRow}>
            <View style={styles.quickGlanceItem}>
              <Text style={styles.quickGlanceValue}>{totalStudents}</Text>
              <Text style={styles.quickGlanceLabel}>Students took this test</Text>
            </View>
            <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={COLORS.subtext} style={{ marginLeft: 'auto' }} />
          </View>
        )}
      </TouchableOpacity>

      {expanded && (
        <View>
          <View style={styles.divider} />

          {attempted && (
            <>
              <View style={styles.prevAttemptRow}>
                <PrevStat label="Best Score" value={bestScore} />
                <PrevStat label="Last Score" value={latestAttempt?.score} />
                <PrevStat label="Attempts" value={attemptCount} />
              </View>

              {completed && (
                <View style={styles.practiceNotice}>
                  <Ionicons name="information-circle-outline" size={13} color={COLORS.practice} />
                  <Text style={styles.practiceNoticeText}>
                    You've completed all {MAX_RANKED_REVISIONS} ranked revisions. Further attempts are practice-only and won't affect your rank.
                  </Text>
                </View>
              )}

              <AttemptHistory attempts={attempts} totalStudents={test.totalStudents} />
            </>
          )}

          {test.graphData && test.graphData.length > 0 && (
            <ScoreDistributionChart
              graphData={test.graphData}
              highlightRanges={highlightRanges}
              latestScore={latestAttempt?.score}
              totalMarks={test.totalMarks}
            />
          )}

          {/* 🔹 Actions row – updated labels */}
          <View style={styles.actionsRow}>
            <View style={{ flexDirection: 'row', flex: 1, gap: 8 }}>
              <SecondaryButton label="Download" icon="download-outline" onPress={() => onReview(test)} />
              <SecondaryButton label="Practice " icon="school-outline" onPress={() => onPractice(test)} />
            </View>
            <ActionButton info={btnInfo} compact onPress={() => onPrimaryAction(test, btnInfo.action)} />
          </View>
        </View>
      )}
    </View>
  );
}

// ---------- SUMMARY HEADER ----------
function SummaryHeader({ summary, totalTests }) {
  const { styles } = useStyles();
  if (!summary) return null;
  const attempted = summary.attemptedTests || 0;
  const progress = totalTests > 0 ? (attempted / totalTests) * 100 : 0;

  return (
    <View style={styles.summaryCard}>
      <View style={styles.summaryRow}>
        <View style={styles.summaryStat}>
          <Text style={styles.summaryValue}>{summary.totalTests}</Text>
          <Text style={styles.summaryLabel}>Total</Text>
        </View>
        <View style={styles.summaryStat}>
          <Text style={[styles.summaryValue, { color: COLORS.revision }]}>{summary.attemptedTests}</Text>
          <Text style={styles.summaryLabel}>Attempted</Text>
        </View>
        <View style={styles.summaryStat}>
          <Text style={[styles.summaryValue, { color: COLORS.start }]}>{summary.notAttemptedTests}</Text>
          <Text style={styles.summaryLabel}>Not Taken</Text>
        </View>
        <View style={styles.summaryStat}>
          <Text style={styles.summaryValue}>{round1(summary.averageScore)}</Text>
          <Text style={styles.summaryLabel}>Avg Score</Text>
        </View>
        <View style={styles.summaryStat}>
          <Text style={styles.summaryValue}>{round1(summary.averageRank)}</Text>
          <Text style={styles.summaryLabel}>Avg Rank</Text>
        </View>
      </View>

      <View style={styles.progressContainer}>
        <View style={styles.progressRow}>
          <Text style={styles.progressLabel}>Overall Progress</Text>
          <Text style={styles.progressPercent}>{Math.round(progress)}%</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.min(progress, 100)}%` }]} />
        </View>
        <Text style={styles.progressDetail}>{attempted} of {totalTests} tests attempted</Text>
      </View>

      <View style={styles.summaryRevisionRow}>
        <View style={[styles.revisionPill, { backgroundColor: COLORS.startBg }]}>
          <Text style={[styles.revisionPillText, { color: COLORS.start }]}>R1: {summary.revision1}</Text>
        </View>
        <View style={[styles.revisionPill, { backgroundColor: COLORS.revisionBg }]}>
          <Text style={[styles.revisionPillText, { color: COLORS.revision }]}>R2: {summary.revision2}</Text>
        </View>
        <View style={[styles.revisionPill, { backgroundColor: COLORS.revision3Bg }]}>
          <Text style={[styles.revisionPillText, { color: COLORS.revision3 }]}>R3: {summary.revision3}</Text>
        </View>
      </View>
    </View>
  );
}

// ---------- STATUS FILTER BAR ----------
function StatusFilterBar({ active, onChange, counts }) {
  const { styles } = useStyles();
  return (
    <View style={styles.filterBar}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterScrollContent}
      >
        {STATUS_FILTERS.map((filter) => {
          const isActive = active === filter.key;
          const count = counts[filter.key] || 0;

          return (
            <TouchableOpacity
              key={filter.key}
              style={[
                styles.filterPill,
                isActive && styles.filterPillActive,
              ]}
              onPress={() => onChange(filter.key)}
            >
              <Text
                style={[
                  styles.filterLabel,
                  isActive && styles.filterLabelActive,
                ]}
              >
                {filter.label}
              </Text>

              <View
                style={[
                  styles.filterBadge,
                  isActive && styles.filterBadgeActive,
                ]}
              >
                <Text
                  style={[
                    styles.filterBadgeText,
                    isActive && styles.filterBadgeTextActive,
                  ]}
                >
                  {count}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ---------- MAIN SCREEN (wrapped) ----------
export default function MockTestScreen() {
  return (
    <ResponsiveStylesProvider>
      <MockTestScreenContent />
    </ResponsiveStylesProvider>
  );
}

// ---------- MAIN SCREEN CONTENT ----------
function MockTestScreenContent() {
  const { styles } = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams?.() || {};
  const mockId = params.mockId;
  const username = params.username;
  const label = params.label;

  const [tests, setTests] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');

  const loadTests = useCallback(async (isRefresh = false) => {
    if (!mockId || !username) {
      setError('Missing mock ID or username. Please go back and try again.');
      setLoading(false);
      return;
    }
    try {
      if (isRefresh) setRefreshing(true); else setLoading(true);
      setError(null);
      const { tests: fetched, summary: fetchedSummary } = await fetchTests({ mockId, username });
      setTests(fetched);
      setSummary(fetchedSummary);
    } catch (e) {
      setError(e.message || 'Failed to load tests');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [mockId, username]);

  useEffect(() => { loadTests(); }, [loadTests]);

  const onRefresh = useCallback(() => loadTests(true), [loadTests]);

  const toggleExpanded = useCallback((testId) => {
    setExpandedId((cur) => (cur === testId ? null : testId));
  }, []);

  const goToTest = useCallback((test, action) => {
    router.push({ pathname: 'Screen/take-test', params: { Testid: String(test.testId), action } });
  }, [router]);

  const goToReview = useCallback((test) => {
    router.push({ pathname: 'Screen/review', params: { Testid: String(test.testId), action: 'review' } });
  }, [router]);

  const goToPractice = useCallback((test) => {
    router.push({ pathname: 'Screen/Practice', params: { Testid: String(test.testId), action: 'Practice' } });
  }, [router]);

  const statusCounts = useMemo(() => {
    const c = { all: tests.length, not_taken: 0, taken: 0, completed: 0 };
    tests.forEach((t) => {
      const completedRevisions = getCompletedRevisions(t);
      const attemptCount = getAttemptCount(t);
      if (attemptCount === 0) c.not_taken += 1;
      else c.taken += 1;
      if (completedRevisions >= MAX_RANKED_REVISIONS) c.completed += 1;
    });
    return c;
  }, [tests]);

  const filteredTests = useMemo(() => {
    let result = tests;
    switch (statusFilter) {
      case 'not_taken': result = result.filter((t) => getAttemptCount(t) === 0); break;
      case 'taken': result = result.filter((t) => getAttemptCount(t) > 0); break;
      case 'completed': result = result.filter((t) => isCompleted(t)); break;
      default: break;
    }
    return result;
  }, [tests, statusFilter]);

  const calculatedSummary = useMemo(() => {
    if (summary) return { ...summary, completedTests: summary.completedTests || 0 };
    let totalTests = tests.length;
    let attemptedTests = 0, notAttemptedTests = 0, completedTests = 0;
    let totalScore = 0, totalRank = 0, scoredAttempts = 0, rankAttempts = 0;
    let revision1 = 0, revision2 = 0, revision3 = 0;

    tests.forEach((test) => {
      const attempts = test.attempts || [];
      const attemptCount = attempts.length;
      if (attemptCount > 0) {
        attemptedTests++;
        attempts.forEach(a => {
          if (a.score != null) { totalScore += a.score; scoredAttempts++; }
          if (a.rank != null) { totalRank += a.rank; rankAttempts++; }
        });
      } else {
        notAttemptedTests++;
      }
      const revisions = new Set(attempts.map(a => a.revision));
      if (revisions.has(1)) revision1++;
      if (revisions.has(2)) revision2++;
      if (revisions.has(3)) revision3++;
      if (revisions.size >= MAX_RANKED_REVISIONS) completedTests++;
    });

    return {
      totalTests,
      attemptedTests,
      notAttemptedTests,
      completedTests,
      averageScore: scoredAttempts > 0 ? totalScore / scoredAttempts : 0,
      averageRank: rankAttempts > 0 ? totalRank / rankAttempts : 0,
      revision1,
      revision2,
      revision3
    };
  }, [tests, summary]);

  const ListHeader = useMemo(() => (
    <>
      <SummaryHeader summary={calculatedSummary} totalTests={tests.length} />
      <StatusFilterBar active={statusFilter} onChange={setStatusFilter} counts={statusCounts} />
    </>
  ), [calculatedSummary, tests.length, statusFilter, statusCounts]);

  // Error / loading screens
  if (!mockId || !username) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />
        <View style={styles.centerWrap}>
          <Ionicons name="alert-circle-outline" size={44} color={COLORS.danger} />
          <Text style={styles.centerTitle}>Missing Information</Text>
          <Text style={styles.centerText}>Mock ID or username not provided.</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => router.back()}>
            <Ionicons name="arrow-back-outline" size={16} color="#fff" />
            <Text style={styles.retryBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />
        <View style={styles.centerWrap}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.centerText}>Loading tests…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />
        <View style={styles.centerWrap}>
          <Ionicons name="alert-circle-outline" size={44} color={COLORS.danger} />
          <Text style={styles.centerTitle}>Couldn't load tests</Text>
          <Text style={styles.centerText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => loadTests()}>
            <Ionicons name="refresh-outline" size={16} color="#fff" />
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />

      <View style={styles.headerWrap}>
        <Text style={styles.headerTitle}>{label || 'Mock Tests'}</Text>
        <Text style={styles.headerSubtitle}>by {username}</Text>
      </View>

      <FlatList
        data={filteredTests}
        keyExtractor={(item, index) => `${item.testId}-${index}`}
        renderItem={({ item }) => (
          <TestCard
            test={item}
            expanded={expandedId === item.testId}
            onToggle={toggleExpanded}
            onPrimaryAction={goToTest}
            onReview={goToReview}
            onPractice={goToPractice}
          />
        )}
        ListHeaderComponent={ListHeader}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
        initialNumToRender={20}
        maxToRenderPerBatch={20}
        windowSize={10}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews={Platform.OS === 'android'}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="document-text-outline" size={48} color={COLORS.subtext} />
            <Text style={styles.emptyText}>No tests in this filter</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}