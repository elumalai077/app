import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
// If you're using Expo instead of react-native-vector-icons directly, swap the
// import above for: import Icon from '@expo/vector-icons/Ionicons';

import colors from '../styles/colors';
import spacing from '../styles/spacing';

/**
 * PostHeader
 * Renders the top section of a post card:
 * - circular profile image
 * - username (bold)
 * - relative timestamp
 * - three-dot "more options" menu icon
 *
 * Wrapped in React.memo since header props rarely change between re-renders
 * (like/save state updates in the parent shouldn't force this to re-render).
 */
const PostHeader = ({ profileImage, username, time, pinned, onMenuPress }) => {
  return (
    <View style={styles.container}>
      <View style={styles.left}>
        <Image
          source={{ uri: profileImage }}
          style={styles.avatar}
          // Basic caching hint for iOS; for advanced disk caching consider
          // react-native-fast-image (see PostImage.js comments).
          resizeMode="cover"
        />
        <View style={styles.textBlock}>
          <Text style={styles.username} numberOfLines={1}>
            {username}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.time}>{time}</Text>
            {pinned && (
              <View style={styles.pinnedBadge}>
                <Text style={styles.pinnedLabel}>Pinned</Text>
              </View>
            )}
          </View>
        </View>
      </View>

      <TouchableOpacity
        onPress={onMenuPress}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        style={styles.menuButton}
      >
        <Icon name="ellipsis-horizontal" size={20} color={colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  avatar: {
    width: spacing.avatarSize,
    height: spacing.avatarSize,
    borderRadius: spacing.avatarSize / 2,
    backgroundColor: colors.placeholder,
  },
  textBlock: {
    marginLeft: spacing.md,
    flexShrink: 1,
  },
  username: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  time: {
    fontSize: 12,
    color: colors.textTertiary,
    marginTop: 2,
  },
  menuButton: {
    padding: spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 2,
  },
  pinnedBadge: {
    marginLeft: spacing.sm,
    backgroundColor: 'rgba(79,110,247,0.12)',
    borderRadius: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  pinnedLabel: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '700',
  },
});

export default React.memo(PostHeader);
