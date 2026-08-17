import { useState, useCallback, useEffect, useRef } from "react";

import { useRouter } from "expo-router";
import { apiCall } from "../services/api";

const PAGE_SIZE = 10;

const HOME_FEED_BASE_URL =
  "https://1tx8dnvqba.execute-api.ap-south-1.amazonaws.com/dev/App_HomeFeed";

/* =========================================================
   EXTRACT FEED DATA
========================================================= */

const extractFeedData = (payload) => {
  /* -------------------------------------------------------
     API directly returns array
  ------------------------------------------------------- */

  if (Array.isArray(payload)) {
    return {
      data: payload,
      hasMore: payload.length === PAGE_SIZE,
      total: payload.length,
    };
  }

  /* -------------------------------------------------------
     API returns:
     
     {
       valid: true,
       data: [],
       hasMore: true,
       total: 100,
       page: 1,
       limit: 10
     }
  ------------------------------------------------------- */

  if (payload && payload.valid && Array.isArray(payload.data)) {
    return {
      data: payload.data,

      hasMore: payload.hasMore ?? payload.data.length === PAGE_SIZE,

      total: payload.total ?? payload.data.length,

      page: payload.page,
      limit: payload.limit,
    };
  }

  /* -------------------------------------------------------
     API returns:
     
     {
       data: []
     }
  ------------------------------------------------------- */

  if (payload && Array.isArray(payload.data)) {
    return {
      data: payload.data,

      hasMore: payload.hasMore ?? payload.data.length === PAGE_SIZE,

      total: payload.total ?? payload.data.length,
    };
  }

  /* -------------------------------------------------------
     API returns:
     
     {
       posts: []
     }
  ------------------------------------------------------- */

  if (payload && Array.isArray(payload.posts)) {
    return {
      data: payload.posts,

      hasMore: payload.hasMore ?? payload.posts.length === PAGE_SIZE,

      total: payload.total ?? payload.posts.length,
    };
  }

  /* -------------------------------------------------------
     Invalid response
  ------------------------------------------------------- */

  return {
    data: [],
    hasMore: false,
    total: 0,
  };
};

/* =========================================================
   SORT POSTS
========================================================= */

/**
 * Order:
 *
 * 1. Pinned posts first
 * 2. Newest createdAt first
 * 3. ID as deterministic fallback
 */

const sortPosts = (posts) => {
  const getTime = (post) => {
    if (post?.createdAt) {
      const parsed = new Date(post.createdAt).getTime();

      if (!Number.isNaN(parsed)) {
        return parsed;
      }
    }

    const numericId = Number(post?.id);

    return Number.isNaN(numericId) ? 0 : numericId;
  };

  return [...posts].sort((a, b) => {
    /* ---------------------------------------------------
         Pinned first
      --------------------------------------------------- */

    const aPinned = a?.pinned ? 1 : 0;

    const bPinned = b?.pinned ? 1 : 0;

    if (aPinned !== bPinned) {
      return bPinned - aPinned;
    }

    /* ---------------------------------------------------
         Newest first
      --------------------------------------------------- */

    const timeDiff = getTime(b) - getTime(a);

    if (timeDiff !== 0) {
      return timeDiff;
    }

    /* ---------------------------------------------------
         Deterministic ID fallback
      --------------------------------------------------- */

    const aId = Number(a?.id) || 0;

    const bId = Number(b?.id) || 0;

    return bId - aId;
  });
};

/* =========================================================
   DEDUPE
========================================================= */

const dedupeById = (posts) => {
  const seen = new Set();

  const result = [];

  for (const post of posts) {
    if (!post) {
      continue;
    }

    const key = String(post.id);

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);

    result.push(post);
  }

  return result;
};

/* =========================================================
   BUILD URL
========================================================= */

const buildFeedUrl = (nextPage, category) => {
  const normalizedCategory = !category || category === "all" ? "all" : category;

  return (
    `${HOME_FEED_BASE_URL}` +
    `?page=${nextPage}` +
    `&limit=${PAGE_SIZE}` +
    `&category=${encodeURIComponent(normalizedCategory)}`
  );
};

/* =========================================================
   SESSION ERROR
========================================================= */

const isSessionExpired = (error) => {
  if (!error) {
    return false;
  }

  if (error?.message === "SESSION_EXPIRED") {
    return true;
  }

  if (error?.code === "SESSION_EXPIRED") {
    return true;
  }

  return false;
};

/* =========================================================
   USE FEED
========================================================= */

export function useFeed(category = "all") {
  const router = useRouter();

  /* -------------------------------------------------------
     STATE
  ------------------------------------------------------- */

  const [posts, setPosts] = useState([]);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [loadingMore, setLoadingMore] = useState(false);

  const [error, setError] = useState("");

  const [page, setPage] = useState(1);

  const [hasMore, setHasMore] = useState(true);

  /* -------------------------------------------------------
     REQUEST CONTROL
  ------------------------------------------------------- */

  /**
   * Every request gets a unique token.
   *
   * Example:
   *
   * Request A starts
   * Request B starts
   *
   * B finishes first.
   *
   * A is ignored because its token
   * is no longer current.
   */

  const requestTokenRef = useRef(0);

  /**
   * Prevent duplicate API calls.
   */

  const isFetchingRef = useRef(false);

  /* =======================================================
     LOAD POSTS
  ======================================================= */

  const loadPosts = useCallback(
    async (isRefresh = false, nextPage = 1) => {
      /* -------------------------------------------------
           Prevent duplicate requests
        ------------------------------------------------- */

      if (isFetchingRef.current) {
        return;
      }

      isFetchingRef.current = true;

      /* -------------------------------------------------
           Request token
        ------------------------------------------------- */

      const myToken = ++requestTokenRef.current;

      try {
        /* -----------------------------------------------
             UI STATE
          ----------------------------------------------- */

        if (isRefresh) {
          setRefreshing(true);
        } else if (nextPage === 1) {
          setLoading(true);
        } else {
          setLoadingMore(true);
        }

        /* -----------------------------------------------
             URL
          ----------------------------------------------- */

        const url = buildFeedUrl(nextPage, category);

        console.log("[Feed] Request:", url);

        /* -----------------------------------------------
             API
             
             apiCall() automatically:
             
             access token
                   ↓
                 401
                   ↓
             refresh token
                   ↓
             save new token
                   ↓
                retry
          ----------------------------------------------- */

        const response = await apiCall(url, {
          method: "GET",
        });

        /* -----------------------------------------------
             Ignore old request
          ----------------------------------------------- */

        if (myToken !== requestTokenRef.current) {
          return;
        }

        /* -----------------------------------------------
             Normalize response
          ----------------------------------------------- */

        const { data: normalizedPosts, hasMore: more } =
          extractFeedData(response);

        /* -----------------------------------------------
             FIRST PAGE
          ----------------------------------------------- */

        if (nextPage === 1) {
          setPosts(dedupeById(normalizedPosts));
        } else if (normalizedPosts.length > 0) {
          /* -----------------------------------------------
             NEXT PAGE
          ----------------------------------------------- */
          setPosts((previous) => dedupeById([...previous, ...normalizedPosts]));
        }

        /* -----------------------------------------------
             HAS MORE
          ----------------------------------------------- */

        setHasMore(more ?? normalizedPosts.length === PAGE_SIZE);

        /* -----------------------------------------------
             SUCCESS
          ----------------------------------------------- */

        setError("");
      } catch (err) {
        /* -----------------------------------------------
             Ignore stale request
          ----------------------------------------------- */

        if (myToken !== requestTokenRef.current) {
          return;
        }

        console.log("[Feed] Error:", err?.message || err);

      

        if (isSessionExpired(err)) {
          router.replace("/login");

          return;
        }

        /* -----------------------------------------------
             NORMAL ERROR
          ----------------------------------------------- */

        setError(err?.message || "Unable to load the latest posts.");

        /* -----------------------------------------------
             Only clear posts on initial page
          ----------------------------------------------- */

        if (nextPage === 1) {
          setPosts([]);
        }
      } finally {
        /* -----------------------------------------------
             Only current request changes loading state
          ----------------------------------------------- */

        if (myToken === requestTokenRef.current) {
          setLoading(false);

          setRefreshing(false);

          setLoadingMore(false);
        }

        isFetchingRef.current = false;
      }
    },
    [category, router],
  );

  /* =======================================================
     INITIAL LOAD
  ======================================================= */

  useEffect(() => {
    /**
     * New category means
     * completely new feed.
     */

    setPage(1);

    setHasMore(true);

    setPosts([]);

    setError("");

    loadPosts(false, 1);
  }, [category, loadPosts]);

  /* =======================================================
     REFRESH
  ======================================================= */

  const refresh = useCallback(() => {
    if (isFetchingRef.current) {
      return;
    }

    setPage(1);

    setHasMore(true);

    loadPosts(true, 1);
  }, [loadPosts]);

  /* =======================================================
     LOAD MORE
  ======================================================= */

  const loadMore = useCallback(() => {
    /* ---------------------------------------------------
         Don't load if:
         
         already loading
         OR
         no more pages
      --------------------------------------------------- */

    if (isFetchingRef.current || !hasMore || loading || loadingMore) {
      return;
    }

    const nextPage = page + 1;

    setPage(nextPage);

    loadPosts(false, nextPage);
  }, [hasMore, loading, loadingMore, page, loadPosts]);

  /* =======================================================
     RETRY
  ======================================================= */

  const retry = useCallback(() => {
    if (isFetchingRef.current) {
      return;
    }

    setPage(1);

    setHasMore(true);

    setError("");

    loadPosts(false, 1);
  }, [loadPosts]);

  /* =======================================================
     RETURN
  ======================================================= */

  return {
    /**
     * Always return sorted posts.
     *
     * pinned
     *   ↓
     * newest
     *   ↓
     * id
     */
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
