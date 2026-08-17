import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Animated,
} from 'react-native';

import colors from '../styles/colors';
import spacing from '../styles/spacing';

// Modern "pill bar" poll style — indigo accent, numbered rank badges,
// animated fill, crown marker on the leading option. Falls back to a
// violet/indigo palette where your theme doesn't define one.
const ACCENT = colors.pollAccent || '#6C5CE7';
const ACCENT_DARK = colors.pollAccentDark || '#5240D6';
const ACCENT_SOFT = colors.pollAccentSoft || 'rgba(108,92,231,0.12)';
const TRACK_BG = colors.pollTrack || 'rgba(15,23,42,0.06)';

const AnimatedBar = ({ percentage, isSelected }) => {
  const widthAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(widthAnim, {
      toValue: percentage,
      duration: 500,
      useNativeDriver: false,
    }).start();
  }, [percentage, widthAnim]);

  const width = widthAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.trackBackground} pointerEvents="none">
      <Animated.View
        style={[
          styles.trackFill,
          { width },
          isSelected && styles.trackFillSelected,
        ]}
      />
    </View>
  );
};

const PostPoll = ({ question, options: initialOptions }) => {
  const [options, setOptions] = useState(initialOptions);

  const selectedOptionId = useMemo(
    () => options.find((option) => option.selected)?.id,
    [options]
  );

  const hasVoted = Boolean(selectedOptionId);

  const totalVotes = useMemo(
    () => options.reduce((sum, option) => sum + option.count, 0),
    [options]
  );

  const leadingOptionId = useMemo(() => {
    if (!hasVoted || totalVotes === 0) return null;
    const top = options.reduce((leader, option) =>
      option.count > leader.count ? option : leader
    );
    const tiedForTop = options.filter((o) => o.count === top.count).length > 1;
    return tiedForTop ? null : top.id;
  }, [options, hasVoted, totalVotes]);

  // Allows changing your vote: tapping a new option moves your vote off the
  // previously-selected one (decrementing its count) and onto the new one
  // (incrementing it). Tapping the currently-selected option is a no-op.
  const handleVote = useCallback((optionId) => {
    setOptions((prevOptions) => {
      const currentlySelected = prevOptions.find((option) => option.selected);

      if (currentlySelected?.id === optionId) {
        return prevOptions;
      }

      return prevOptions.map((option) => {
        if (option.id === optionId) {
          return { ...option, selected: true, count: option.count + 1 };
        }
        if (option.id === currentlySelected?.id) {
          return { ...option, selected: false, count: Math.max(0, option.count - 1) };
        }
        return option;
      });
    });
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.questionMark}>
          <Text style={styles.questionMarkText}>?</Text>
        </View>
        <Text style={styles.question}>{question}</Text>
      </View>

      <View style={styles.optionsGroup}>
        {options.map((option, index) => {
          const percentage = totalVotes
            ? Math.round((option.count / totalVotes) * 100)
            : 0;
          const isSelected = selectedOptionId === option.id;
          const isLeading = leadingOptionId === option.id;

          return (
            <TouchableOpacity
              key={option.id}
              activeOpacity={0.7}
              onPress={() => handleVote(option.id)}
              style={[
                styles.card,
                isSelected && styles.cardSelected,
                !hasVoted && styles.cardIdle,
              ]}
            >
              {hasVoted && (
                <AnimatedBar percentage={percentage} isSelected={isSelected} />
              )}

              <View style={styles.cardContent}>
                <View style={styles.leftSide}>
                  <View
                    style={[
                      styles.rankBadge,
                      isSelected && styles.rankBadgeSelected,
                    ]}
                  >
                    {isSelected ? (
                      <Text style={styles.rankBadgeCheck}>✓</Text>
                    ) : (
                      <Text
                        style={[
                          styles.rankBadgeText,
                          isSelected && styles.rankBadgeTextSelected,
                        ]}
                      >
                        {String.fromCharCode(65 + index)}
                      </Text>
                    )}
                  </View>

                  <Text style={styles.optionLabel} numberOfLines={2}>
                    {option.label}
                  </Text>

                  {isLeading && (
                    <Text style={styles.crown}> 👑</Text>
                  )}
                </View>

                {hasVoted && (
                  <Text
                    style={[
                      styles.percentageText,
                      isLeading && styles.percentageTextLeading,
                    ]}
                  >
                    {percentage}%
                  </Text>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.footerRow}>
        <View style={styles.footerIconDot} />
        <Text style={styles.voteHint}>
          {hasVoted
            ? `${totalVotes.toLocaleString()} vote${totalVotes === 1 ? '' : 's'} · Anonymous · Tap another to change your vote`
            : 'Tap an option to vote'}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },

  // ---- Header ----
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  questionMark: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: ACCENT,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  questionMarkText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  question: {
    flex: 1,
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: -0.2,
    lineHeight: 22,
    color: colors.textPrimary,
  },

  // ---- Options as separate cards (not one grouped block) ----
  optionsGroup: {
    gap: 10,
  },
  card: {
    borderRadius: 16,
    backgroundColor: colors.background,
    borderWidth: 1.5,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  cardIdle: {
    borderColor: colors.border,
  },
  cardSelected: {
    borderColor: ACCENT,
  },

  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
  },
  leftSide: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
  },

  // Animated fill track, sits behind content
  trackBackground: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: TRACK_BG,
  },
  trackFill: {
    height: '100%',
    backgroundColor: 'rgba(108,92,231,0.10)',
  },
  trackFillSelected: {
    backgroundColor: ACCENT_SOFT,
  },

  // ---- Rank badge (replaces radio circle) ----
  rankBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
    backgroundColor: colors.background,
  },
  rankBadgeSelected: {
    borderColor: ACCENT,
    backgroundColor: ACCENT,
  },
  rankBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  rankBadgeTextSelected: {
    color: '#FFFFFF',
  },
  rankBadgeCheck: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  // ---- Text ----
  optionLabel: {
    fontSize: 14.5,
    fontWeight: '600',
    color: colors.textPrimary,
    flexShrink: 1,
    lineHeight: 19,
  },
  crown: {
    fontSize: 13,
  },
  percentageText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.textSecondary,
    marginLeft: spacing.sm,
    minWidth: 34,
    textAlign: 'right',
  },
  percentageTextLeading: {
    color: ACCENT_DARK,
  },

  // ---- Footer ----
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm + 2,
    paddingHorizontal: 4,
  },
  footerIconDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: ACCENT,
    marginRight: 6,
    ...Platform.select({ android: { marginTop: 1 } }),
  },
  voteHint: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});

export default React.memo(PostPoll);