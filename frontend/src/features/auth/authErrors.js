const FIREBASE_ERROR_MESSAGES = {
  "auth/invalid-email": "Please enter a valid email address.",
  "auth/user-disabled": "This account has been disabled. Please contact support.",
  "auth/user-not-found": "No account was found with that email address.",
  "auth/wrong-password": "Incorrect email or password. Please try again.",
  "auth/invalid-credential": "Incorrect email or password. Please try again.",
  "auth/email-already-in-use": "An account with this email already exists. Try signing in instead.",
  "auth/weak-password": "Password must be at least 6 characters long.",
  "auth/operation-not-allowed": "Email/password sign-in is not enabled for this Firebase project.",
  "auth/too-many-requests": "Too many attempts. Please wait a moment and try again.",
  "auth/network-request-failed": "Network error while contacting Firebase. Check your internet connection.",
  "auth/configuration-not-found": "Firebase Authentication is not configured properly. Check frontend/.env."
};

export function getAuthErrorMessage(error, fallback = "Authentication failed. Please try again.") {
  if (!error) return fallback;
  if (error.code && FIREBASE_ERROR_MESSAGES[error.code]) {
    return FIREBASE_ERROR_MESSAGES[error.code];
  }
  return error.message || fallback;
}

export function getProfileErrorMessage(error) {
  if (!error) return null;
  if (error.code === "NETWORK_ERROR") {
    return "Signed in to Firebase, but the ReSource backend is unreachable. Start the backend server and retry.";
  }
  if (error.status === 401) {
    return "Your session could not be verified by the backend. Please try signing in again.";
  }
  if (error.status === 404) {
    return "Your ReSource profile was not found on the server yet. Backend profile sync may be pending.";
  }
  return error.message || "Failed to load your ReSource profile from the server.";
}
