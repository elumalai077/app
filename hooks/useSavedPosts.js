import { useState, useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import { apiCall } from '../services/api';

const PAGE_SIZE = 10;
const HOME_FEED_BASE_URL = 'https://1tx8dnvqba.execute-api.ap-south-1.amazonaws.com/dev/App_HomeFeed';

/**
 * Extract posts array and pagination metadata from the API response.
 */
const extractFeedData = (payload) => {
  if (Array.isArray(payload)) {
    return { data: payload, hasMore: payload.length === PAGE_SIZE, total: payload.length };
  }

  if (payload && payload.valid && Array.isArray(payload.data)) {
    return {
      data: payload.data,
      hasMore: payload.hasMore ?? false,
      total: payload.total ?? payload.data.length,
      page: payload.page,
      limit: payload.limit,
    };
  }

  if (payload && Array.isArray(payload.data)) {
    return { data: payload.data, hasMore: payload.data.length === PAGE_SIZE, total: payload.data.length };
  }
  if (payload && Array.isArray(payload.posts)) {
    return { data: payload.posts, hasMore: payload.posts.length === PAGE_SIZE, total: payload.posts.length };
  }

  return { data: [], hasMore: false, total: 0 };
};

/**
 * Sort posts: pinned first, then newest first, with a deterministic
 * tie-breaker on id so equal timestamps don't jitter between renders.
 */
const sortPosts = (posts) => {
  const getTime = (post) => {
    const parsed = post.createdAt ? new Date(post.createdAt).getTime() : NaN;
    return Number.isNaN(parsed) ? Number(post.id) || 0 : parsed;
  };

  return [...posts].sort((a, b) => {
    const aPinned = a.pinned ? 1 : 0;
    const bPinned = b.pinned ? 1 : 0;
    if (aPinned !== bPinned) return bPinned - aPinned;

    const timeDiff = getTime(b) - getTime(a);
    if (timeDiff !== 0) return timeDiff;

    return (Number(b.id) || 0) - (Number(a.id) || 0);
  });
};

/**
 * De-duplicate posts by id, keeping the first occurrence.
 */
const dedupeById = (posts) => {
  const seen = new Set();
  const result = [];
  for (const post of posts) {
    const key = String(post.id);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(post);
  }
  return result;
};

const buildFeedUrl = (nextPage, category) => {
  const normalizedCategory = !category || category === 'all' ? 'all' : category;
  return `${HOME_FEED_BASE_URL}?page=${nextPage}&limit=${PAGE_SIZE}&category=${encodeURIComponent(normalizedCategory)}`;
};

/**
 * Shared feed-loading hook.
 *
 * @param {string} category - 'all' (or falsy) for the full feed, or a fixed
 *   category like 'mocktest' to lock this hook instance to that category.
 *
 * Used by:
 *   - HomeScreen: category is dynamic (chip selection), so pass the
 *     currently-selected category and this hook re-fetches when it changes.
 *   - MockTestScreen: category is fixed to 'mocktest', same hook, same
 *     pagination/refresh/error behavior, just a constant category.
 */
export function useSavedPosts(category = 'all') {
  const router = useRouter();

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  // Race-condition / duplicate-request guards.
  const requestTokenRef = useRef(0);
  const isFetchingRef = useRef(false);

  const loadPosts = useCallback(async (isRefresh = false, nextPage = 1) => {
    const myToken = ++requestTokenRef.current;
    isFetchingRef.current = true;

    try {
      if (!isRefresh && nextPage === 1) {
        setLoading(true);
      } else if (isRefresh) {
        setRefreshing(true);
      }

      const url = buildFeedUrl(nextPage, category);
      const response = await apiCall(url);

      if (myToken !== requestTokenRef.current) return;

      const { data: normalizedPosts, hasMore: more } = extractFeedData(response);

      if (nextPage === 1) {
        setPosts(dedupeById(normalizedPosts));
      } else if (normalizedPosts.length > 0) {
        setPosts((prev) => dedupeById([...prev, ...normalizedPosts]));
      }

      setHasMore(more !== undefined ? more : normalizedPosts.length === PAGE_SIZE);
      setError('');
    } catch (err) {
      if (myToken !== requestTokenRef.current) return;

      if (err?.message === 'SESSION_EXPIRED') {
        router.replace('/login');
        return;
      }

      setError(err?.message || 'Unable to load the latest posts.');
      if (nextPage === 1) {
        setPosts([]);
      }
    } finally {
      if (myToken === requestTokenRef.current) {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
        isFetchingRef.current = false;
      }
    }
  }, [category, router]);

  // Initial load, and reload whenever category changes.
  useEffect(() => {
    setPage(1);
    setHasMore(true);
    loadPosts(false, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const refresh = useCallback(() => {
    setPage(1);
    setHasMore(true);
    loadPosts(true, 1);
  }, [loadPosts]);

  const loadMore = useCallback(() => {
    if (isFetchingRef.current || !hasMore || loading) return;

    const nextPage = page + 1;
    isFetchingRef.current = true;
    setLoadingMore(true);
    setPage(nextPage);
    loadPosts(false, nextPage);
  }, [hasMore, loading, page, loadPosts]);

  const retry = useCallback(() => {
    setPage(1);
    setHasMore(true);
    loadPosts(false, 1);
  }, [loadPosts]);

  return {
    posts: sortPosts(posts),
    loading,
    refreshing,
    loadingMore,
    error,
    hasMore,
    refresh,
    loadMore,
    retry,
  };
}