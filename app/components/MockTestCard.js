import React, { useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
// npm install react-native-svg  (already present in most Expo projects)

import colors from '../styles/colors';
import spacing from '../styles/spacing';

/**
 * Local warm-neutral palette for this card.
 * Pulls from your theme file first (colors.js) and falls back to a
 * premium off-white / charcoal / amber palette if those keys don't
 * exist yet. Once you're happy with the look, feel free to promote
 * these into colors.js directly (e.g. colors.amber, colors.charcoal).
 */
const palette = {
  cardBg: colors.cardBackgroundAlt ?? '#FFFFFF',
  pageBg: colors.background ?? '#FAF7F2', // subtle beige, visible behind the card
  border: colors.borderSubtle ?? 'rgba(20,16,12,0.05)',
  charcoal: colors.textCharcoal ?? '#262220',
  textSecondary: colors.textSecondaryWarm ?? '#948E86',
  amber: colors.amber ?? '#C9752E',
  amberTint: colors.amberTint ?? '#F6E3D0',
  green: colors.success ?? '#3F8F5F',
  track: colors.placeholderWarm ?? '#EFEAE3',
};

const RING_SIZE = 52;
const RING_STROKE = 5;

const ProgressRing = ({ percentage, complete }) => {
  const radius = (RING_SIZE - RING_STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (circumference * percentage) / 100;
  const ringColor = complete ? palette.green : palette.amber;

  return (
    <View style={styles.ringWrapper}>
      <Svg width={RING_SIZE} height={RING_SIZE}>
        <Circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={radius}
          stroke={palette.track}
          strokeWidth={RING_STROKE}
          fill="none"
        />
        <Circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={radius}
          stroke={ringColor}
          strokeWidth={RING_STROKE}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
        />
      </Svg>
      <View style={styles.ringLabel}>
        <Text style={[styles.ringPercent, complete && { color: palette.green }]}>
          {Math.round(percentage)}%
        </Text>
      </View>
    </View>
  );
};

const MockTestCard = ({ data, onMenuPress, index }) => {
  const router = useRouter();

  const handlePress = useCallback(() => {
    if (!data?.id) {
      if (__DEV__) {
        console.warn('MockTestCard: missing data.id, cannot navigate');
      }
      return;
    }
    const params = new URLSearchParams({
      mockId: String(data.id),
      username: data.username ?? '',
      label: data.label ?? '',
    }).toString();
    router.push(`/Screen/TestListScreen?${params}`);
  }, [router, data?.id, data?.username, data?.label]);

  const handleMenu = useCallback(() => {
    if (!data?.id) return;
    onMenuPress?.(data.id);
  }, [onMenuPress, data?.id]);

  if (!data) return null;

  // Compute progress values
  const total = data.totalTests ?? 0;
  const completed = data.completedTests ?? 0;
  const remaining = Math.max(total - completed, 0);

  const percentage =
    typeof data.completionPercentage === 'number'
      ? data.completionPercentage
      : total > 0
      ? (completed / total) * 100
      : 0;

  const clampedPercentage = Math.min(Math.max(percentage, 0), 100);
  const isComplete = total > 0 && completed >= total;
  const hasMenu = typeof onMenuPress === 'function';

  const buttonLabel = isComplete
    ? 'Review Tests'
    : completed > 0
    ? 'Continue Testing'
    : 'Start Testing';

  // Order badge — falls back to 1 if no index/order was passed in
  const badgeNumber = data.order ?? data.position ?? index ?? 1;

  return (
    <View style={styles.wrapper}>
      <View style={styles.card}>
        {/* Header: number badge + title/label + circular menu */}
        <View style={styles.header}>
          

          <View style={styles.headerText}>
            <Text style={styles.label} numberOfLines={1}>
              {data.label}
            </Text>
            {!!data.language && (
              <Text style={styles.language}>{data.language}</Text>
            )}
          </View>

          {hasMenu && (
            <Pressable
              onPress={handleMenu}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="More options"
              style={({ pressed }) => [
                styles.menuButton,
                pressed && styles.menuButtonPressed,
              ]}
            >
              <Text style={styles.menuIcon}>⋮</Text>
            </Pressable>
          )}
        </View>

        {/* Body: progress ring + stats */}
        <View style={styles.body}>
          <ProgressRing percentage={clampedPercentage} complete={isComplete} />

          <View style={styles.stats}>
            <Text style={styles.statPrimary}>
              <Text style={styles.statNumber}>{completed}</Text> completed
            </Text>
            <Text style={styles.statSecondary}>
              <Text style={styles.statNumber}>{remaining}</Text> remaining
            </Text>
            <Text style={styles.statTotal}>{total} tests total</Text>
          </View>
        </View>

        {/* Action */}
        <Pressable
          onPress={handlePress}
          accessibilityRole="button"
          accessibilityLabel={buttonLabel}
          hitSlop={8}
          style={({ pressed }) => [
            styles.button,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.buttonText}>{buttonLabel}</Text>
          <Text style={styles.buttonArrow}>→</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
  
  },
  card: {
    backgroundColor: palette.cardBg,
    borderRadius: 20,
    padding: spacing.lg ?? 20,
    borderWidth: 1,
    borderColor: palette.border,
    // very subtle shadow — barely-there depth, not a heavy drop shadow
    shadowColor: '#3A2E22',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 1,
  },

  /* Header */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg ?? 20,
  },
  numberBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: palette.amberTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  numberBadgeText: {
    fontSize: 14,
    fontWeight: '700',
    color: palette.amber,
  },
  headerText: {
    flex: 1,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    color: palette.charcoal,
    lineHeight: 19,
    letterSpacing: -0.2,
  },
  language: {
    marginTop: 3,
    fontSize: 10.5,
    fontWeight: '600',
    color: palette.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  menuButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.xs,
  },
  menuButtonPressed: {
    backgroundColor: 'rgba(20,16,12,0.04)',
  },
  menuIcon: {
    fontSize: 16,
    color: palette.textSecondary,
    fontWeight: '700',
  },

  /* Body: ring + stats */
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg ?? 20,
  },
  ringWrapper: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md ?? 18,
  },
  ringLabel: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringPercent: {
    fontSize: 12.5,
    fontWeight: '800',
    color: palette.charcoal,
  },
  stats: {
    flex: 1,
    justifyContent: 'center',
  },
  statPrimary: {
    fontSize: 13,
    fontWeight: '500',
    color: palette.textSecondary,
    marginBottom: 3,
  },
  statSecondary: {
    fontSize: 13,
    fontWeight: '500',
    color: palette.textSecondary,
    marginBottom: 6,
  },
  statNumber: {
    fontWeight: '700',
    color: palette.charcoal,
  },
  statTotal: {
    fontSize: 11,
    fontWeight: '500',
    color: palette.textSecondary,
    opacity: 0.7,
  },

  /* Button — white with a charcoal border, black text */
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: palette.charcoal,
    paddingVertical: 11,
    width: '100%',
  },
  buttonPressed: {
    backgroundColor: palette.track,
  },
  buttonText: {
    color: palette.charcoal,
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  buttonArrow: {
    color: palette.amber,
    fontSize: 14,
    fontWeight: '700',
  },
});

export default React.memo(MockTestCard);