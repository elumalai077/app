import AsyncStorage from '@react-native-async-storage/async-storage';

const LOGIN_URL =
  'https://8ub7hzprcg.execute-api.ap-south-1.amazonaws.com/App_Login';

const REGISTER_URL =
  'https://8ub7hzprcg.execute-api.ap-south-1.amazonaws.com/create_account';

const REFRESH_URL =
  'https://1tx8dnvqba.execute-api.ap-south-1.amazonaws.com/dev/App_refresh-token';

const LOGOUT_URL =
  'https://8ub7hzprcg.execute-api.ap-south-1.amazonaws.com/App_Logout';

// Canonical storage keys. Only ever write/read these two names so token
// state can't silently split across 'refreshToken' vs 'refresh_token'.
const ACCESS_TOKEN_KEY = 'accessToken';
const REFRESH_TOKEN_KEY = 'refreshToken';
const USER_KEY = 'user';

function extractAuthTokens(payload = {}) {
  const tokenBundle = payload.tokens || payload;
  const accessToken =
    tokenBundle?.accessToken ||
    tokenBundle?.access_token ||
    payload?.accessToken ||
    payload?.access_token ||
    null;
  const refreshToken =
    tokenBundle?.refreshToken ||
    tokenBundle?.refresh_token ||
    payload?.refreshToken ||
    payload?.refresh_token ||
    null;

  return { accessToken, refreshToken };
}

async function parseJsonResponse(response) {
  const rawText = await response.text();
  if (!rawText) return {};
  try {
    return JSON.parse(rawText);
  } catch {
    console.log('[auth] Non-JSON response:', response.status, rawText);
    throw new Error(`Unexpected response (status ${response.status})`);
  }
}

export async function login(username, password) {
  const response = await fetch(LOGIN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  const data = await parseJsonResponse(response);

  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Login failed');
  }

  await persistAuthData(data);

  return data;
}

export async function register(userData) {
  const response = await fetch(REGISTER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(userData),
  });

  const data = await parseJsonResponse(response);

  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Registration failed');
  }

  await persistAuthData(data);

  return data;
}

async function persistAuthData(data) {
  const { accessToken, refreshToken } = extractAuthTokens(data);

  if (accessToken) {
    await AsyncStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  }

  if (refreshToken) {
    await AsyncStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }

  if (data.user) {
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(data.user));
  }
}

// Get access token
export async function getAccessToken() {
  return await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
}

// Get refresh token
export async function getRefreshToken() {
  return await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
}

// Save tokens. Refresh tokens are often rotated (single-use) by the
// server, so only overwrite the stored refresh token when a new one is
// actually returned — otherwise keep the existing one.
export async function saveTokens({ accessToken, refreshToken } = {}) {
  if (accessToken) {
    await AsyncStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  }

  if (refreshToken) {
    await AsyncStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
}

// Refresh access token using refresh token.
//
// IMPORTANT: do NOT send the expired access token as an Authorization
// header here. If App_refresh-token has an API Gateway authorizer
// attached, an expired JWT gets an explicit deny — HTTP 403 with body
// {"message":"Forbidden"} — before the request ever reaches the Lambda.
// Since the access token is *always* expired by the time refresh is
// called, that header can never succeed if an authorizer is attached.
// The refresh token in the body is the only credential this call needs.
export async function refreshToken() {
  const refreshTokenValue = await getRefreshToken();

  if (!refreshTokenValue) {
    throw new Error('No refresh token available');
  }

  const response = await fetch(REFRESH_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      refreshToken: refreshTokenValue,
      refresh_token: refreshTokenValue,
    }),
  });

  const data = await parseJsonResponse(response);

  console.log('[refreshToken] status', response.status, 'body', data);

  if (!response.ok) {
    throw new Error(data.message || `Token refresh failed (HTTP ${response.status})`);
  }

  const { accessToken, refreshToken: nextRefreshToken } = extractAuthTokens(data);

  if (!accessToken) {
    throw new Error(data.message || 'Token refresh failed: no access token returned');
  }

  await saveTokens({
    accessToken,
    refreshToken: nextRefreshToken || refreshTokenValue,
  });

  return accessToken;
}

// Wrapper used by apiCall: on any refresh failure, clear local session so
// the app doesn't keep retrying with dead tokens, then rethrow so the
// caller (apiCall) can surface SESSION_EXPIRED to the UI.
export async function refreshAccessToken() {
  try {
    return await refreshToken();
  } catch (error) {
    await logout();
    throw error;
  }
}

// Get user
export async function getStoredUser() {
  try {
    const user = await AsyncStorage.getItem(USER_KEY);
    return user ? JSON.parse(user) : null;
  } catch {
    return null;
  }
}

// Check login without triggering a network refresh. Use this for simple
// "do we have a session on disk" checks (e.g. splash screen routing).
export async function hasStoredSession() {
  const [accessToken, refreshTokenValue] = await Promise.all([
    getAccessToken(),
    getRefreshToken(),
  ]);
  return Boolean(accessToken || refreshTokenValue);
}

// Check login, attempting a refresh if there's no access token but a
// refresh token exists. This performs a network call and can clear
// storage on failure — callers that just want a cheap local check should
// use hasStoredSession() instead.
export async function isLoggedIn() {
  try {
    const token = await getAccessToken();
    if (token) return true;

    const refreshTokenValue = await getRefreshToken();
    if (!refreshTokenValue) return false;

    await refreshAccessToken();
    return true;
  } catch {
    return false;
  }
}

// Logout
export async function logout() {
  try {
    const accessToken = await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
    const refreshTokenValue = await AsyncStorage.getItem(REFRESH_TOKEN_KEY);

    if (accessToken || refreshTokenValue) {
      await fetch(LOGOUT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
        },
        body: JSON.stringify({ refreshToken: refreshTokenValue }),
      });
    }
  } catch (error) {
    console.log('Server logout failed:', error);
  } finally {
    await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, USER_KEY]);
  }
}

// Alias for logout
export async function clearAuth() {
  await logout();
}