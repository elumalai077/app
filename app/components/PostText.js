import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Linking,
} from 'react-native';

import colors from '../styles/colors';
import spacing from '../styles/spacing';

// Allow more content to remain visible before the read-more action appears.
const COLLAPSED_LINES = 18;


const toRuns = (item) => {
  if (Array.isArray(item)) {
    return item.filter((run) => run && typeof run.text === 'string' && run.text.length > 0);
  }
  return typeof item === 'string' && item.length > 0 ? [{ text: item }] : [];
};

const runsToPlainText = (runs) => runs.map((run) => run.text).join('');

const normalizeSlides = (value) => {
  if (!Array.isArray(value)) {
    return typeof value === 'string' && value.trim().length > 0 ? [[{ text: value }]] : [];
  }

  if (value.length === 0) return [];

  const first = value[0];
  if (Array.isArray(first)) {
    return value.map((slide) => toRuns(slide));
  }

  const isRunsArray = value.every((entry) => entry && typeof entry === 'object' && typeof entry.text === 'string');
  if (isRunsArray) {
    return [value.filter((run) => run && typeof run.text === 'string' && run.text.length > 0)];
  }

  const isStringArray = value.every((entry) => typeof entry === 'string');
  if (isStringArray) {
    return value.map((entry) => [{ text: entry }]);
  }

  return [value.filter((entry) => entry && typeof entry === 'object' && typeof entry.text === 'string')];
};

const PostText = ({ text, texts, onReadMore }) => {
  const textItems = useMemo(() => {
    const source = Array.isArray(texts)
      ? texts
      : Array.isArray(text)
        ? text
        : text
          ? [text]
          : [];

    return normalizeSlides(source)
      .map((runs) => runs.filter((run) => run && typeof run.text === 'string' && run.text.length > 0))
      .filter((runs) => runs.length > 0 && runsToPlainText(runs).trim().length > 0);
  }, [texts, text]);

  // Stable signature of the actual content — used to detect when this
  // instance has been handed genuinely different text (vs. just a
  // re-render with the same content), so we know when to reset
  // per-slide caches instead of carrying over stale state.
  const contentSignature = useMemo(
    () => textItems.map(runsToPlainText).join('\u0000'),
    [textItems]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);
  const [truncatedMap, setTruncatedMap] = useState({});
  const [measuredMap, setMeasuredMap] = useState({});
  const scrollViewRef = useRef(null);

  // Reset carousel position + per-slide measurement caches whenever the
  // actual text content changes underneath this component (e.g. the
  // parent updates the post in place without remounting PostText).
  useEffect(() => {
    setTruncatedMap({});
    setMeasuredMap({});
    setActiveIndex(0);
    scrollViewRef.current?.scrollTo({ x: 0, animated: false });
  }, [contentSignature]);

  const handleWrapperLayout = useCallback((event) => {
    const { width } = event.nativeEvent.layout;
    setContainerWidth((prev) => (width && width !== prev ? width : prev));
  }, []);

  const handleCarouselScroll = useCallback(
    (event) => {
      const offsetX = event.nativeEvent.contentOffset.x;
      const width = event.nativeEvent.layoutMeasurement.width;
      if (!width || textItems.length === 0) return;
      const rawIndex = Math.round(offsetX / width);
      const clamped = Math.max(0, Math.min(rawIndex, textItems.length - 1));
      setActiveIndex(clamped);
    },
    [textItems.length]
  );

  const scrollToIndex = useCallback(
    (index) => {
      if (!containerWidth || !scrollViewRef.current) return;
      const clamped = Math.max(0, Math.min(index, textItems.length - 1));
      scrollViewRef.current.scrollTo({ x: clamped * containerWidth, animated: true });
      setActiveIndex(clamped);
    },
    [containerWidth, textItems.length]
  );

  const goPrev = useCallback(() => scrollToIndex(activeIndex - 1), [scrollToIndex, activeIndex]);
  const goNext = useCallback(() => scrollToIndex(activeIndex + 1), [scrollToIndex, activeIndex]);

  const handleTextLayout = useCallback(
    (index) => (e) => {
      if (measuredMap[index]) return;
      const { lines } = e.nativeEvent;
      setTruncatedMap((prev) => ({ ...prev, [index]: lines.length > COLLAPSED_LINES }));
      setMeasuredMap((prev) => ({ ...prev, [index]: true }));
    },
    [measuredMap]
  );

  const handleReadMore = useCallback(
    (index) => () => {
      if (truncatedMap[index] && onReadMore) {
        onReadMore(index);
      }
    },
    [truncatedMap, onReadMore]
  );

  if (textItems.length === 0) {
    return null;
  }

  const renderRunsWithLinks = (runs, index) => (
    runs.map((run, runIndex) => {
      const parts = (run.text || '').split(/(https?:\/\/[^\s]+)/g);

      return (
        <Text
          key={`run-${index}-${runIndex}`}
          style={[run.bold && styles.bold, run.italic && styles.italic]}
        >
          {parts.map((part, partIndex) => {
            if (!part.startsWith('http')) {
              return <Text key={`${index}-${runIndex}-${partIndex}`}>{part}</Text>;
            }

            return (
              <Text
                key={`${index}-${runIndex}-${partIndex}`}
                style={styles.linkText}
                onPress={() => Linking.openURL(part)}
              >
                {part}
              </Text>
            );
          })}
        </Text>
      );
    })
  );

  return (
    <View style={styles.container}>
      <View style={styles.wrapper} onLayout={handleWrapperLayout}>
        {containerWidth > 0 && (
          <ScrollView
            ref={scrollViewRef}
            horizontal
            pagingEnabled
            bounces={false}
            alwaysBounceHorizontal={false}
            overScrollMode="never"
            decelerationRate="fast"
            scrollEventThrottle={16}
            showsHorizontalScrollIndicator={false}
            style={styles.scrollView}
            contentContainerStyle={{ width: containerWidth * textItems.length }}
            onMomentumScrollEnd={handleCarouselScroll}
            onScrollEndDrag={handleCarouselScroll}
          >
            {textItems.map((runs, index) => (
              <View key={`slide-${index}`} style={[styles.slide, { width: containerWidth }]}>
                <View style={styles.card}>
                  {!measuredMap[index] && (
                    <Text
                      style={[styles.text, styles.measurer]}
                      onTextLayout={handleTextLayout(index)}
                    >
                      {runsToPlainText(runs)}
                    </Text>
                  )}

                  <Text style={styles.label}>Text Post</Text>
                  <Text style={styles.text} numberOfLines={COLLAPSED_LINES}>
                    {renderRunsWithLinks(runs, index)}
                  </Text>

                  {truncatedMap[index] && (
                    <TouchableOpacity
                      onPress={handleReadMore(index)}
                      activeOpacity={0.6}
                      style={styles.toggleButton}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityRole="button"
                      accessibilityLabel="Read more of this post"
                    >
                      <Text style={styles.toggle}>Read More</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
          </ScrollView>
        )}

        {textItems.length > 1 && (
          <>
            <View style={styles.counterBadge}>
              <Text style={styles.counterText}>
                {activeIndex + 1} / {textItems.length}
              </Text>
            </View>

            {activeIndex > 0 && (
              <TouchableOpacity
                style={[styles.arrowButton, styles.arrowLeft]}
                onPress={goPrev}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Previous text"
              >
                <Text style={styles.arrowText}>‹</Text>
              </TouchableOpacity>
            )}

            {activeIndex < textItems.length - 1 && (
              <TouchableOpacity
                style={[styles.arrowButton, styles.arrowRight]}
                onPress={goNext}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Next text"
              >
                <Text style={styles.arrowText}>›</Text>
              </TouchableOpacity>
            )}

            <View style={styles.pagination}>
              {textItems.map((_, index) => (
                <View
                  key={`dot-${index}`}
                  style={[styles.dot, index === activeIndex && styles.activeDot]}
                />
              ))}
            </View>
          </>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.xs,
  },
  wrapper: {
    width: '100%',
  },
  scrollView: {
    flexGrow: 0,
  },
  slide: {},
  card: {
    backgroundColor: '#F7F8FF',
    borderRadius: spacing.imageRadius,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.accent,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.xs,
  },
  text: {
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: 0.15,
    color: colors.textPrimary,
  },
  linkText: {
    color: colors.accent,
    textDecorationLine: 'underline',
  },
  bold: {
    fontWeight: '700',
  },
  italic: {
    fontStyle: 'italic',
  },
  measurer: {
    position: 'absolute',
    opacity: 0,
    top: -9999,
    left: -9999,
  },
  toggleButton: {
    marginTop: spacing.xs,
    alignSelf: 'flex-start',
  },
  toggle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.accent,
  },
  pagination: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  activeDot: {
    width: 14,
    backgroundColor: colors.accent,
  },
  counterBadge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  counterText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  arrowButton: {
    position: 'absolute',
    top: '50%',
    marginTop: -16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowLeft: {
    left: spacing.sm,
  },
  arrowRight: {
    right: spacing.sm,
  },
  arrowText: {
    color: '#FFFFFF',
    fontSize: 20,
    lineHeight: 22,
    fontWeight: '700',
    marginTop: -2,
  },
});

export default React.memo(PostText);