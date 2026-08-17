import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import PostCard from '../components/PostCard';
import { useFeed } from '../../hooks/useFeed';
import colors from '../styles/colors';
import spacing from '../styles/spacing';

const PRIMARY_COLOR = colors.primary || '#2563EB';

const TYPE_LABELS = {
  announcement: 'Announcements',
  image: 'Images',
  text: 'Text Posts',
};

const ALL_FILTER = 'all';

const HomeScreen = () => {
  const router = useRouter();

  const [selectedCategory, setSelectedCategory] =
    useState(ALL_FILTER);

  const {
    posts,
    loading,
    refreshing,
    loadingMore,
    error: feedError,
    refresh,
    loadMore,
    retry,
  } = useFeed(selectedCategory);

  const filterOptions = useMemo(
    () => [ALL_FILTER, ...Object.keys(TYPE_LABELS)],
    []
  );

  const handlePostPress = useCallback(
    (post) => {
      router.push({
        pathname: '/post/[id]',
        params: {
          id: String(post?.id ?? ''),
          post: JSON.stringify(post ?? {}),
        },
      });
    },
    [router]
  );

  const renderPost = useCallback(
    ({ item: post }) => (
      <PostCard
        post={post}
        onPress={() => handlePostPress(post)}
        onMenuPress={() =>
          console.log('Menu pressed:', post.id)
        }
      />
    ),
    [handlePostPress]
  );

  const keyExtractor = useCallback(
    (item) => String(item.id),
    []
  );

  const renderChip = useCallback(
    (type) => {
      const isActive =
        selectedCategory === type;

      const label =
        type === ALL_FILTER
          ? 'All'
          : TYPE_LABELS[type] || type;

      return (
        <TouchableOpacity
          key={type}
          style={[
            styles.chip,
            isActive && styles.chipActive,
          ]}
          onPress={() =>
            setSelectedCategory(type)
          }
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityState={{
            selected: isActive,
          }}
          accessibilityLabel={`Filter by ${label}`}
        >
          <Text
            style={[
              styles.chipText,
              isActive && styles.chipTextActive,
            ]}
          >
            {label}
          </Text>
        </TouchableOpacity>
      );
    },
    [selectedCategory]
  );

  const hasAnyPosts = posts.length > 0;

  const showInitialError =
    !!feedError &&
    !hasAnyPosts &&
    !loading;

  const emptyState = useMemo(() => {
    if (!hasAnyPosts) {
      return {
        title: 'Your feed is empty',
        subtitle:
          'New mock tests, announcements, and study material will show up here as soon as they’re posted.',
      };
    }

    return {
      title:
        `No ${
          selectedCategory === ALL_FILTER
            ? 'posts'
            : (
                TYPE_LABELS[selectedCategory] ||
                selectedCategory
              ).toLowerCase()
        } yet`,
      subtitle:
        'Try a different category, or check back later for new updates.',
    };
  }, [hasAnyPosts, selectedCategory]);

  return (
    <SafeAreaView
      style={styles.screen}
      edges={['top']}
    >
      <StatusBar
        barStyle="dark-content"
        backgroundColor={colors.background}
      />

      {/* Header */}
      <View style={styles.headerBar}>
        <Text style={styles.headerTitle}>
          VETRIRANK
        </Text>

        {hasAnyPosts && (
          <Text style={styles.headerSubtitle}>
            {posts.length}{' '}
            {posts.length === 1
              ? 'post'
              : 'posts'}
          </Text>
        )}
      </View>

      {/* Error banner */}
      {feedError && hasAnyPosts ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>
            {feedError}
          </Text>
        </View>
      ) : null}

      {/* Category filters */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroll}
        contentContainerStyle={
          styles.chipsContainer
        }
      >
        {filterOptions.map(renderChip)}
      </ScrollView>

      {/* Initial loading */}
      {loading && posts.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="large"
            color={PRIMARY_COLOR}
          />

          <Text style={styles.loadingText}>
            Loading feed...
          </Text>
        </View>
      ) : showInitialError ? (
        /* Error state */
        <View style={styles.loadingContainer}>
          <Text style={styles.emptyTitle}>
            Couldn't load your feed
          </Text>

          <Text style={styles.emptySub}>
            {feedError}
          </Text>

          <TouchableOpacity
            style={styles.emptyAction}
            onPress={retry}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Retry loading feed"
          >
            <Text style={styles.emptyActionText}>
              Retry
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        /* Feed */
        <FlatList
          data={posts}
          renderItem={renderPost}
          keyExtractor={keyExtractor}
          contentContainerStyle={[
            styles.feed,
            posts.length === 0 &&
              styles.feedEmpty,
          ]}
          showsVerticalScrollIndicator={false}

          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={PRIMARY_COLOR}
              colors={[PRIMARY_COLOR]}
            />
          }

          onEndReached={loadMore}
          onEndReachedThreshold={0.4}

          removeClippedSubviews
          maxToRenderPerBatch={10}
          windowSize={7}
          initialNumToRender={10}

          ListFooterComponent={
            loadingMore ? (
              <View
                style={
                  styles.loadingMoreContainer
                }
              >
                <ActivityIndicator
                  size="small"
                  color={PRIMARY_COLOR}
                />

                <Text
                  style={
                    styles.loadingMoreText
                  }
                >
                  Loading more posts...
                </Text>
              </View>
            ) : null
          }

          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View
                style={styles.emptyIconCircle}
              >
                <Text style={styles.emptyIcon}>
                  {selectedCategory === ALL_FILTER
                    ? '📭'
                    : '🔍'}
                </Text>
              </View>

              <Text style={styles.emptyTitle}>
                {emptyState.title}
              </Text>

              <Text style={styles.emptySub}>
                {emptyState.subtitle}
              </Text>

              {hasAnyPosts &&
                selectedCategory !==
                  ALL_FILTER && (
                  <TouchableOpacity
                    style={styles.emptyAction}
                    onPress={() =>
                      setSelectedCategory(
                        ALL_FILTER
                      )
                    }
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel="Clear filter and show all posts"
                  >
                    <Text
                      style={
                        styles.emptyActionText
                      }
                    >
                      Show all posts
                    </Text>
                  </TouchableOpacity>
                )}
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  headerBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },

  headerTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: colors.textPrimary,
    letterSpacing: 1.2,
  },

  headerSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    color:
      colors.textSecondary || '#666',
  },

  chipsScroll: {
    flexGrow: 0,
    marginBottom: spacing.sm,
  },

  chipsContainer: {
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },

  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    backgroundColor:
      colors.chipBackground || '#EEF2F6',
    marginRight: spacing.xs,
  },

  chipActive: {
    backgroundColor: PRIMARY_COLOR,
  },

  chipText: {
    fontSize: 13,
    fontWeight: '500',
    color:
      colors.textSecondary || '#666',
  },

  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },

  errorBanner: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
  },

  errorText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '500',
  },

  feed: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xxl,
  },

  feedEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },

  loadingText: {
    marginTop: spacing.sm,
    color:
      colors.textSecondary || '#666',
    fontSize: 14,
  },

  loadingMoreContainer: {
    paddingVertical: spacing.md,
    alignItems: 'center',
  },

  loadingMoreText: {
    marginTop: spacing.xs,
    color:
      colors.textSecondary || '#666',
    fontSize: 13,
  },

  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },

  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor:
      colors.chipBackground || '#EEF2F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },

  emptyIcon: {
    fontSize: 32,
  },

  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },

  emptySub: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },

  emptyAction: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    backgroundColor: PRIMARY_COLOR,
  },

  emptyActionText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default HomeScreen;
