import React, { useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import PostCard from '../components/PostCard1';
import { useFeed } from '../../hooks/useFeed';
import colors from '../styles/colors';
import spacing from '../styles/spacing';

const PRIMARY_COLOR = colors.primary || '#2563EB';

// This screen only loads posts of type "mocktest"
const MOCKTEST_CATEGORY = 'mocktest';

const MockTestScreen = () => {
  const router = useRouter();

  const {
    posts,
    loading,
    refreshing,
    loadingMore,
    error: feedError,
    refresh,
    loadMore,
    retry,
  } = useFeed(MOCKTEST_CATEGORY);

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
        onMenuPress={() => console.log('Menu pressed:', post.id)}
      />
    ),
    [handlePostPress]
  );

  const keyExtractor = useCallback(
    (item) => String(item.id),
    []
  );

  const hasAnyPosts = posts.length > 0;

  const showInitialError =
    !!feedError &&
    !hasAnyPosts &&
    !loading;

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
          MOCK TESTS
        </Text>

        {hasAnyPosts && (
          <Text style={styles.headerSubtitle}>
            {posts.length}{' '}
            {posts.length === 1 ? 'test' : 'tests'}
          </Text>
        )}
      </View>

      {/* Error while posts are already visible */}
      {feedError && hasAnyPosts ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>
            {feedError}
          </Text>
        </View>
      ) : null}

      {/* Initial loading */}
      {loading && posts.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="large"
            color={PRIMARY_COLOR}
          />

          <Text style={styles.loadingText}>
            Loading mock tests...
          </Text>
        </View>
      ) : showInitialError ? (
        /* Initial error */
        <View style={styles.loadingContainer}>
          <Text style={styles.emptyTitle}>
            Couldn't load mock tests
          </Text>

          <Text style={styles.emptySub}>
            {feedError}
          </Text>

          <TouchableOpacity
            style={styles.emptyAction}
            onPress={retry}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Retry loading mock tests"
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
            posts.length === 0 && styles.feedEmpty,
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
              <View style={styles.loadingMoreContainer}>
                <ActivityIndicator
                  size="small"
                  color={PRIMARY_COLOR}
                />

                <Text style={styles.loadingMoreText}>
                  Loading more mock tests...
                </Text>
              </View>
            ) : null
          }

          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Text style={styles.emptyIcon}>
                  📝
                </Text>
              </View>

              <Text style={styles.emptyTitle}>
                No mock tests yet
              </Text>

              <Text style={styles.emptySub}>
                New mock tests will show up here as
                soon as they're posted.
              </Text>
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
    textTransform: 'capitalize',
  },

  headerSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary || '#666',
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
    color: colors.textSecondary || '#666',
    fontSize: 14,
  },

  loadingMoreContainer: {
    paddingVertical: spacing.md,
    alignItems: 'center',
  },

  loadingMoreText: {
    marginTop: spacing.xs,
    color: colors.textSecondary || '#666',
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

export default MockTestScreen;