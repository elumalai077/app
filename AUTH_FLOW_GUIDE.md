# Authentication Flow Guide - Token Refresh Implementation

## Complete Flow Overview

```
App Start (index.jsx)
    ↓
Check Access Token
    ├── Token Exists → Navigate to /screens (Tabs)
    └── No Token → Navigate to /login
         ↓
    User Enters Credentials
         ↓
    Login API Call (POST /App_Login)
         ↓
    Response with accessToken + refreshToken
         ↓
    Save Both Tokens to AsyncStorage
         ↓
    Navigate to Home Screen
         ↓
    User Makes API Calls
         ├── Token Valid (200-399) → Success
         ├── Token Expired (401) → Auto-Refresh
         │    ├── POST /App_refresh-token
         │    ├── Get New accessToken
         │    └── Retry Original Request
         └── Refresh Failed → Logout & Redirect to Login
```

## Files Structure

```
services/
├── authService.js    # Token storage, refresh logic
├── api.js           # API wrapper with auto-refresh
└── (other services)

app/
├── index.jsx        # Auth check on startup
├── login.jsx        # Login screen
├── _layout.tsx      # Route definitions
└── screens/
    ├── profile.jsx
    ├── HomeScreen.js
    └── _layout.tsx
```

## Step-by-Step Implementation

### 1. Login Flow

**File:** `services/authService.js`

```javascript
export async function login(username, password) {
  // POST to login endpoint
  // Save accessToken & refreshToken to AsyncStorage
  // Save user data
}
```

**Usage in Component:**

```javascript
import { login } from '../services/authService';

const handleLogin = async () => {
  await login(username, password);
  router.replace('/screens');
};
```

### 2. Token Refresh Logic

**File:** `services/authService.js`

When access token expires (401 error):

```javascript
export async function refreshAccessToken() {
  const refreshToken = await AsyncStorage.getItem('refreshToken');
  
  // POST to refresh endpoint
  // Get new accessToken
  // Save new tokens
  // Return new accessToken
}
```

### 3. API Wrapper (Auto-Refresh on 401)

**File:** `services/api.js`

```javascript
export async function apiFetch(url, options = {}) {
  let token = await getAccessToken();
  
  // Make request with token
  let response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  
  // If 401 (expired token)
  if (response.status === 401) {
    try {
      // Refresh token
      token = await refreshAccessToken();
      
      // Retry request with new token
      response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (error) {
      // Refresh failed - logout
      await logout();
      throw error;
    }
  }
  
  return response;
}
```

### 4. Making API Calls in Components

**WRONG (Don't do this):**

```javascript
// Direct fetch without token handling
const response = await fetch('https://api.com/data');
```

**CORRECT (Use the wrapper):**

```javascript
import { apiCall } from '../services/api';

// Usage
const data = await apiCall('https://api.com/data', {
  method: 'GET',
});
```

## Example: Fetching User Profile

```javascript
import { apiCall } from '../services/api';

useEffect(() => {
  const fetchProfile = async () => {
    try {
      const data = await apiCall(
        'https://api.example.com/user/profile',
        { method: 'GET' }
      );
      setProfile(data);
    } catch (error) {
      console.log(error); // "Session expired. Please login again."
      // User will be logged out automatically if token refresh fails
    }
  };
  
  fetchProfile();
}, []);
```

## Token Expiration Handling

### Scenario 1: Access Token Expires

1. User makes API request
2. Backend returns 401 (Unauthorized)
3. `apiFetch` interceptor catches 401
4. Automatically calls `refreshAccessToken()`
5. Gets new accessToken from refresh endpoint
6. Retries original request with new token
7. Success ✅

### Scenario 2: Refresh Token Expired

1. Access token expires
2. App tries to refresh using refresh token
3. Refresh endpoint returns error (refresh token invalid)
4. `refreshAccessToken()` catches error
5. Calls `logout()` automatically
6. Clears all tokens from storage
7. Redirects user to login screen
8. User logs in again

## Best Practices

1. **Always use `apiFetch()` or `apiCall()`** - Never use raw `fetch()` for authenticated requests
2. **No manual token handling** - Token refresh happens automatically
3. **Logout on refresh failure** - User is logged out if refresh token expires
4. **Store both tokens** - accessToken (short-lived) + refreshToken (long-lived)
5. **Handle errors gracefully** - Show user-friendly error messages

## Testing

### Test 1: Valid Login
```
1. Open app
2. Enter credentials
3. Navigate to home screen
✅ Should see tabs and profile data
```

### Test 2: Token Refresh (Simulate Expiry)
```
1. Login successfully
2. Manually delete accessToken from AsyncStorage (DevTools)
3. Try to access a protected endpoint
4. App should automatically refresh token
✅ Should work without asking user to login again
```

### Test 3: Session Timeout (Both Tokens Expired)
```
1. Login successfully
2. Manually delete both tokens from AsyncStorage
3. Try to access any endpoint
4. App should redirect to login
✅ User sees login screen
```

## API Endpoints Reference

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/App_Login` | POST | Login with username/password |
| `/App_refresh-token` | POST | Get new accessToken using refreshToken |

### Login Request
```json
{
  "username": "elumalai",
  "password": "123456"
}
```

### Login Response
```json
{
  "success": true,
  "tokens": {
    "accessToken": "eyJ...",
    "refreshToken": "eyJ..."
  },
  "user": {
    "userId": "...",
    "username": "elumalai",
    "email": "elumalai@gmail.com"
  }
}
```

### Refresh Token Request
```json
{
  "refreshToken": "eyJ..."
}
```

### Refresh Token Response
```json
{
  "success": true,
  "tokens": {
    "accessToken": "eyJ...",
    "refreshToken": "eyJ..."
  }
}
```
