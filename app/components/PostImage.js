import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  Animated,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  Linking,
  ScrollView,
} from 'react-native';

import colors from '../styles/colors';
import spacing from '../styles/spacing';

/**
 * PostImage
 * Renders the "image post" content type:
 * - carousel of images, rounded corners, resizeMode="cover"
 * - container HEIGHT adapts to each image's own aspect ratio (Twitter/X style),
 *   clamped to a sane min/max and animated as the user swipes
 * - shows a placeholder/spinner while the image loads
 * - swaps to react-native-fast-image automatically if you have it installed
 * - optionally shows a "Pinned Post" banner above the media (isPinned prop)
 *
 * ASPECT RATIO NOTE:
 * If your data already includes each image's aspect ratio (width / height),
 * pass it as `item.aspectRatio` — this avoids an extra network round trip.
 * If it's missing, we fall back to Image.getSize() to measure it, then the
 * box animates to the correct height once the measurement resolves.
 *
 * CACHING NOTE:
 * React Native's built-in <Image> already disk-caches on iOS by default.
 * On Android, caching is more limited. For robust cross-platform disk
 * caching, install `react-native-fast-image` and replace the <Image>
 * usage below with <FastImage source={{ uri, priority: FastImage.priority.normal }} />.
 * The component API (props) below is intentionally identical either way,
 * so swapping the implementation later requires no changes to PostCard.
 *
 * PINNED POST NOTE:
 * `isPinned` is typically a post-level property (not image-level), so in
 * most apps you'll pass it down from PostCard, e.g.:
 *   <PostImage isPinned={post.isPinned} images={post.images} ... />
 */
const URL_REGEX = /(https?:\/\/[^\s]+)/g;
// Non-global, anchored regex used to test whether a single split "part" is
// itself a URL. A global regex is stateful (it tracks lastIndex between
// .test() calls), which caused intermittent mis-detection when iterating
// over multiple parts. This one is stateless and safe to reuse per-call.
const isUrlPart = (str) => /^https?:\/\/[^\s]+$/.test(str);

// Fallback aspect ratio (width / height) used until an image's real ratio
// is known.
const DEFAULT_ASPECT_RATIO = 4 / 3;
// Clamp how tall/short the box is allowed to get relative to its width, so
// a very panoramic or very tall photo doesn't blow out the layout.
// height = width * heightFactor
const MIN_HEIGHT_FACTOR = 0.66; // widest allowed box (e.g. ~3:2 landscape)
const MAX_HEIGHT_FACTOR = 1.5; // tallest allowed box (portrait cap)

const getHeightFactor = (aspectRatio) => {
  const raw = aspectRatio && aspectRatio > 0 ? 1 / aspectRatio : 1 / DEFAULT_ASPECT_RATIO;
  return Math.min(Math.max(raw, MIN_HEIGHT_FACTOR), MAX_HEIGHT_FACTOR);
};

/**
 * PinnedBanner
 * Small label rendered above the media when a post is pinned.
 * Kept as its own component so it's easy to swap for a different
 * design (corner badge, ribbon, chip, etc.) later.
 */
const PinnedBanner = () => (
  <View style={styles.pinnedBanner}>
    <Text style={styles.pinnedBannerIcon}>📌</Text>
    <Text style={styles.pinnedBannerText}>Pinned Post</Text>
  </View>
);

const PostImage = ({ uri, images, description, onReadMore, isPinned = false }) => {
  const imageItems = useMemo(() => {
    if (Array.isArray(images) && images.length > 0) {
      return images.map((item) => (typeof item === 'string' ? { uri: item } : item));
    }
    return uri ? [{ uri }] : [];
  }, [images, uri]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  // Horizontal ScrollView paging needs an explicit pixel width per slide —
  // percentage widths ('100%') don't resolve reliably as scroll content,
  // which breaks swipe/paging. We measure the wrapper once via onLayout
  // and use that pixel value for every slide + image.
  const [containerWidth, setContainerWidth] = useState(0);
  const scrollViewRef = useRef(null);

  // Aspect ratios supplied directly in the data (no network round trip needed).
  const suppliedAspectRatios = useMemo(() => {
    const map = {};
    imageItems.forEach((item, index) => {
      if (item.aspectRatio && item.aspectRatio > 0) {
        map[index] = item.aspectRatio;
      }
    });
    return map;
  }, [imageItems]);

  // Aspect ratios measured on-device for images that didn't supply one.
  const [measuredAspectRatios, setMeasuredAspectRatios] = useState({});

  const aspectRatios = useMemo(
    () => ({ ...measuredAspectRatios, ...suppliedAspectRatios }),
    [measuredAspectRatios, suppliedAspectRatios]
  );

  useEffect(() => {
    imageItems.forEach((item, index) => {
      if (suppliedAspectRatios[index] || measuredAspectRatios[index]) return;
      Image.getSize(
        item.uri,
        (w, h) => {
          if (h > 0) {
            setMeasuredAspectRatios((prev) => ({ ...prev, [index]: w / h }));
          }
        },
        () => {
          // Measurement failed (e.g. network error) — default ratio is used instead.
        }
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageItems]);

  // Animated box height — recalculated whenever the active image or its
  // aspect ratio changes, and whenever the wrapper's own width is measured.
  const animatedHeight = useRef(new Animated.Value(0)).current;
  const hasSetInitialHeight = useRef(false);

  useEffect(() => {
    if (!containerWidth) return;
    const factor = getHeightFactor(aspectRatios[activeIndex]);
    const targetHeight = containerWidth * factor;

    if (!hasSetInitialHeight.current) {
      // First measurement: snap instantly, no animation.
      animatedHeight.setValue(targetHeight);
      hasSetInitialHeight.current = true;
      return;
    }

    Animated.timing(animatedHeight, {
      toValue: targetHeight,
      duration: 220,
      useNativeDriver: false, // height can't use the native driver
    }).start();
  }, [containerWidth, activeIndex, aspectRatios, animatedHeight]);

  const handleWrapperLayout = useCallback((event) => {
    const { width } = event.nativeEvent.layout;
    setContainerWidth((prev) => (width && width !== prev ? width : prev));
  }, []);

  const handleLoadEnd = useCallback(() => setLoaded(true), []);
  const handleError = useCallback(() => setLoaded(true), []);

  const handleCarouselScroll = useCallback((event) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const width = event.nativeEvent.layoutMeasurement.width;
    if (!width) return;
    const nextIndex = Math.round(offsetX / width);
    setActiveIndex(nextIndex);
  }, []);

  const scrollToIndex = useCallback(
    (index) => {
      if (!containerWidth || !scrollViewRef.current) return;
      const clamped = Math.max(0, Math.min(index, imageItems.length - 1));
      scrollViewRef.current.scrollTo({ x: clamped * containerWidth, animated: true });
      setActiveIndex(clamped);
    },
    [containerWidth, imageItems.length]
  );

  const goPrev = useCallback(() => scrollToIndex(activeIndex - 1), [scrollToIndex, activeIndex]);
  const goNext = useCallback(() => scrollToIndex(activeIndex + 1), [scrollToIndex, activeIndex]);

  const handleLinkPress = useCallback(async (url) => {
    const supported = await Linking.canOpenURL(url);
    if (supported) {
      await Linking.openURL(url);
    }
  }, []);

  const hasExtraText = useMemo(() => {
    if (!description) return false;
    return description.length > 120;
  }, [description]);

  const previewText = useMemo(() => {
    if (!description) return '';
    return description.length > 120 ? `${description.slice(0, 120).trim()}...` : description;
  }, [description]);

  const renderDescription = () => {
    if (!description) return null;

    const parts = previewText.split(URL_REGEX).filter(Boolean);

    return (
      <View style={styles.captionContainer}>
        <Text style={styles.captionText}>
          {parts.map((part, index) => {
            if (isUrlPart(part)) {
              return (
                <Text
                  key={`link-${index}`}
                  style={styles.captionLink}
                  onPress={() => handleLinkPress(part)}
                >
                  {part}
                </Text>
              );
            }

            return (
              <Text key={`text-${index}`} style={styles.captionText}>
                {part}
              </Text>
            );
          })}
        </Text>

        {hasExtraText && (
          <TouchableOpacity onPress={onReadMore} activeOpacity={0.7}>
            <Text style={styles.readMoreText}>Read More</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  if (imageItems.length === 0) {
    return null;
  }

  return (
    <View>
      {isPinned && <PinnedBanner />}

      <Animated.View
        style={[styles.wrapper, { height: animatedHeight }]}
        onLayout={handleWrapperLayout}
      >
        {!loaded && (
          <View style={styles.placeholder}>
            <ActivityIndicator size="small" color={colors.textTertiary} />
          </View>
        )}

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
            contentContainerStyle={{ width: containerWidth * imageItems.length }}
            onMomentumScrollEnd={handleCarouselScroll}
          >
            {imageItems.map((item, index) => (
              <View key={`slide-${index}`} style={[styles.slide, { width: containerWidth }]}>
                <Image
                  source={{ uri: item.uri }}
                  style={styles.image}
                  resizeMode="cover"
                  onLoadEnd={handleLoadEnd}
                  onError={handleError}
                />
              </View>
            ))}
          </ScrollView>
        )}

        {imageItems.length > 1 && (
          <>
            {/* Image counter, e.g. "2 / 5" */}
            <View style={styles.counterBadge}>
              <Text style={styles.counterText}>
                {activeIndex + 1} / {imageItems.length}
              </Text>
            </View>

            {/* Left arrow */}
            {activeIndex > 0 && (
              <TouchableOpacity
                style={[styles.arrowButton, styles.arrowLeft]}
                onPress={goPrev}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                activeOpacity={0.7}
              >
                <Text style={styles.arrowText}>‹</Text>
              </TouchableOpacity>
            )}

            {/* Right arrow */}
            {activeIndex < imageItems.length - 1 && (
              <TouchableOpacity
                style={[styles.arrowButton, styles.arrowRight]}
                onPress={goNext}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                activeOpacity={0.7}
              >
                <Text style={styles.arrowText}>›</Text>
              </TouchableOpacity>
            )}

            <View style={styles.pagination}>
              {imageItems.map((_, index) => (
                <View
                  key={`dot-${index}`}
                  style={[styles.dot, index === activeIndex && styles.activeDot]}
                />
              ))}
            </View>
          </>
        )}
      </Animated.View>
      {renderDescription()}
    </View>
  );
};

const styles = StyleSheet.create({
  pinnedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
  },
  pinnedBannerIcon: {
    fontSize: 12,
    marginRight: 6,
    color: colors.textTertiary,
  },
  pinnedBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textTertiary,
  },
  wrapper: {
    width: '100%',
    borderRadius: spacing.imageRadius,
    overflow: 'hidden',
    backgroundColor: colors.placeholder,
  },
  scrollView: {
    flex: 1,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  slide: {
    height: '100%',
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
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  activeDot: {
    width: 14,
    backgroundColor: '#FFFFFF',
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
  captionContainer: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  captionText: {
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  captionLink: {
    color: colors.accent,
    textDecorationLine: 'underline',
  },
  readMoreText: {
    marginTop: spacing.xs,
    color: colors.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  placeholder: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.placeholder,
  },
  errorState: {
    opacity: 0.6,
  },
});

export default React.memo(PostImage);