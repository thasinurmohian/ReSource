import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, updateProfile } from "firebase/auth";
import { auth, firebaseConfigured } from "../../lib/firebase.js";
import { apiRequest } from "../../lib/api.js";
import { getAuthErrorMessage, getProfileErrorMessage } from "./authErrors.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);

  const syncIdRef = useRef(0);
  const registeringRef = useRef(false);

  const loadProfileForUser = useCallback(async user => {
    const syncId = ++syncIdRef.current;
    if (!user) {
      setProfile(null);
      setProfileError(null);
      setProfileLoading(false);
      return null;
    }

    setProfileLoading(true);
    setProfileError(null);
    try {
      const token = await user.getIdToken();
      const result = await apiRequest("/profiles/me", { token });
      if (syncId !== syncIdRef.current) return null;
      setProfile(result);
      setProfileError(null);
      return result;
    } catch (err) {
      if (syncId !== syncIdRef.current) return null;
      setProfile(null);
      setProfileError(getProfileErrorMessage(err));
      return null;
    } finally {
      if (syncId === syncIdRef.current) {
        setProfileLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return undefined;
    }

    return onAuthStateChanged(auth, async user => {
      setFirebaseUser(user);
      if (registeringRef.current) {
        setLoading(false);
        return;
      }
      await loadProfileForUser(user);
      setLoading(false);
    });
  }, [loadProfileForUser]);

  const refreshProfile = useCallback(async () => {
    if (!firebaseUser) return null;
    return loadProfileForUser(firebaseUser);
  }, [firebaseUser, loadProfileForUser]);

  const register = useCallback(async ({ name, email, password, role }) => {
    if (!auth) throw new Error("Firebase is not configured. Configure frontend/.env first.");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName) throw new Error("Full name is required.");

    registeringRef.current = true;
    const syncId = ++syncIdRef.current;

    let credential;
    try {
      credential = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
    } catch (err) {
      registeringRef.current = false;
      throw new Error(getAuthErrorMessage(err, "Could not create your Firebase account."));
    }

    try {
      await updateProfile(credential.user, { displayName: trimmedName });
      const token = await credential.user.getIdToken(true);
      setFirebaseUser(credential.user);

      // TODO(backend-coordination): Shared API_CONTRACT.md defines GET/PATCH /api/profiles/me
      // (deriving identity strictly from the verified Firebase Bearer token), not POST /api/profiles/register.
      // Confirm with Minhaz that PATCH /api/profiles/me supports initial profile provisioning/upsert
      // without accepting firebaseUid in the request body.
      setProfileLoading(true);
      setProfileError(null);
      const newProfile = await apiRequest("/profiles/me", {
        method: "PATCH",
        token,
        body: { displayName: trimmedName, role }
      });

      if (syncId === syncIdRef.current) {
        setProfile(newProfile);
        setProfileError(null);
      }
      return newProfile;
    } catch (err) {
      if (syncId === syncIdRef.current) {
        setProfile(null);
        const message =
          err?.code === "NETWORK_ERROR" || err?.status
            ? `Your Firebase account was created, but syncing your ReSource profile failed: ${getProfileErrorMessage(err)}`
            : getAuthErrorMessage(err, "Account created in Firebase, but profile setup failed.");
        setProfileError(message);
        throw new Error(message);
      }
      return null;
    } finally {
      registeringRef.current = false;
      if (syncId === syncIdRef.current) {
        setProfileLoading(false);
      }
    }
  }, []);

  const login = useCallback(async (email, password) => {
    if (!auth) throw new Error("Firebase is not configured. Configure frontend/.env first.");
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      throw new Error(getAuthErrorMessage(err, "Sign in failed. Please check your credentials."));
    }
  }, []);

  const logout = useCallback(async () => {
    syncIdRef.current += 1;
    try {
      if (auth) await signOut(auth);
      setFirebaseUser(null);
      setProfile(null);
      setProfileError(null);
    } catch (err) {
      throw new Error(getAuthErrorMessage(err, "Could not sign out cleanly. Please try again."));
    }
  }, []);

  const value = useMemo(
    () => ({
      firebaseUser,
      profile,
      loading,
      profileLoading,
      profileError,
      register,
      login,
      logout,
      refreshProfile,
      firebaseConfigured
    }),
    [firebaseUser, profile, loading, profileLoading, profileError, register, login, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
