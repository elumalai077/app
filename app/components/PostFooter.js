import React, { useRef, useCallback } from 'react';
import {
  View,
  Text,
  Animated,
  Pressable,
  StyleSheet,
  Share,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

import colors from '../styles/colors';
import spacing from '../styles/spacing';

/**
 * Small reusable "pop" animation used by the action buttons.
 * Now also animates a subtle background pill opacity on press.
 */
const usePressScale = () => {
  const scale = useRef(new Animated.Value(1)).current;
  const bg = useRef(new Animated.Value(0)).current;

  const onPressIn = useCallback(() => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 0.8,
        useNativeDriver: true,
        speed: 40,
        bounciness: 8,
      }),
      Animated.timing(bg, {
        toValue: 1,
        duration: 120,
        useNativeDriver: true,
      }),
    ]).start();
  }, [scale, bg]);

  const onPressOut = useCallback(() => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 20,
        bounciness: 10,
      }),
      Animated.timing(bg, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [scale, bg]);

  return { scale, bg, onPressIn, onPressOut };
};

const PostFooter = ({
  liked,
  saved,
  likes,
  saves,
  onToggleLike,
  onToggleSave,
  shareText = 'Check out this post!',
  onShare,
}) => {
  const likeAnim = usePressScale();
  const saveAnim = usePressScale();
  const shareAnim = usePressScale();

  const handleShare = async () => {
    if (onShare) {
      onShare();
      return;
    }

    try {
      await Share.share({
        message: shareText,
      });
    } catch (error) {
      console.log('Share Error:', error);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.leftGroup}>
        {/* Like */}
        <Pressable
          onPress={onToggleLike}
          onPressIn={likeAnim.onPressIn}
          onPressOut={likeAnim.onPressOut}
          style={styles.actionGroup}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Animated.View
            style={[
              styles.iconPill,
              {
                backgroundColor: liked
                  ? colors.likeSubtle ?? 'rgba(255,59,92,0.12)'
                  : 'transparent',
                transform: [{ scale: likeAnim.scale }],
              },
            ]}
          >
            <Icon
              name={liked ? 'heart' : 'heart-outline'}
              size={spacing.iconSize}
              color={liked ? colors.like : colors.textSecondary}
            />
          </Animated.View>

          <Text style={[styles.count, liked && { color: colors.like }]}>
            {likes}
          </Text>
        </Pressable>

        {/* Save 
        <Pressable
          onPress={onToggleSave}
          onPressIn={saveAnim.onPressIn}
          onPressOut={saveAnim.onPressOut}
          style={styles.actionGroup}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Animated.View
            style={[
              styles.iconPill,
              {
                backgroundColor: saved
                  ? colors.saveSubtle ?? 'rgba(0,122,255,0.12)'
                  : 'transparent',
                transform: [{ scale: saveAnim.scale }],
              },
            ]}
          >
            <Icon
              name={saved ? 'bookmark' : 'bookmark-outline'}
              size={spacing.iconSize}
              color={saved ? colors.save : colors.textSecondary}
            />
          </Animated.View>

          <Text style={[styles.count, saved && { color: colors.save }]}>
            {saves}
          </Text>
        </Pressable>*/}
      </View>

      {/* Share — icon only, pushed to the far right 
      <Pressable
        onPress={handleShare}
        onPressIn={shareAnim.onPressIn}
        onPressOut={shareAnim.onPressOut}
        style={styles.shareGroup}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Animated.View
          style={[
            styles.iconPill,
            { transform: [{ scale: shareAnim.scale }] },
          ]}
        >
          <Icon
            name="paper-plane-outline"
            size={spacing.iconSize}
            color={colors.textSecondary}
          />
        </Animated.View>
      </Pressable>*/}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    marginTop: spacing.md,
  },

  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  actionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: spacing.xl,
  },

  shareGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  iconPill: {
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },

  count: {
    marginLeft: spacing.xs,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});

export default React.memo(PostFooter);