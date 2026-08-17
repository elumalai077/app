import { getAccessToken, refreshAccessToken } from "./authService";
import { DeviceEventEmitter } from "react-native";

let refreshPromise = null;

function getRefreshPromise() {
  if (!refreshPromise) {
    refreshPromise = refreshAccessToken().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

function createSessionExpiredError() {
  DeviceEventEmitter.emit("SESSION_EXPIRED");

  const error = new Error("SESSION_EXPIRED");
  error.code = "SESSION_EXPIRED";

  return error;
}

export async function apiCall(url, options = {}, retry = true) {
  const makeRequest = async (token) => {
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    return fetch(url, {
      ...options,
      headers,
    });
  };

  let token = await getAccessToken();

  

  let response = await makeRequest(token);

  console.log("[apiCall] Initial response:", response.status);

  // Access token rejected
  if ((response.status === 401 || response.status === 403) && retry) {
    console.log(
      "[apiCall] Access token rejected:",
      response.status
    );

    try {
      token = await getRefreshPromise();

      console.log(
        "[apiCall] Refresh result:",
        token ? "SUCCESS" : "FAILED"
      );

      if (!token) {
        throw createSessionExpiredError();
      }

      // Retry original request with new access token
      response = await makeRequest(token);

      console.log(
        "[apiCall] Retry response:",
        response.status
      );

    } catch (error) {
      console.log("[apiCall] Refresh error:", error);

      if (error?.code === "SESSION_EXPIRED") {
        throw error;
      }

      throw createSessionExpiredError();
    }
  }

  if (!response.ok) {
    const errorText = await response.text();

    console.log(
      "[apiCall] Final error:",
      response.status,
      errorText
    );

    const error = new Error(
      errorText || `API request failed: ${response.status}`
    );

    error.status = response.status;

    throw error;
  }

  return response.json();
}

const FEED_ACTION_URL =
  "https://vwto9mh9h9.execute-api.ap-south-1.amazonaws.com/dev/feed/action";

export async function postAction(postId, action, value) {
  if (!postId) {
    throw new Error("Missing postId");
  }

  const payload = {
    postId: String(postId),
    action,
    value: Boolean(value),
  };

  return apiCall(FEED_ACTION_URL, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export default apiCall;