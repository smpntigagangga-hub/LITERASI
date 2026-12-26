/**
 * Context autentikasi Google Firebase + status peran (ADMIN / GURU / SISWA)
 * dengan gate kesiapan auth (authReady) dan penanganan akun nonaktif.
 */
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { auth, googleProvider, testFirestoreConnection } from '../firebase/config';
import { ensureUserAndProgress } from '../firebase/services';
import type { StudentProgress, UserProfile } from '../types/litera';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  progress: StudentProgress | null;
  connectionStatus: 'checking' | 'connected' | 'offline' | 'error';
  signingIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshUserData: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function translateAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error && 'code' in error
      ? String((error as { code?: string }).code)
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Jendela masuk Google ditutup sebelum selesai. Coba klik tombol masuk lagi.';
    case 'auth/popup-blocked':
      return 'Browser memblokir jendela pop-up login Google. Izinkan pop-up untuk domain ini lalu coba lagi.';
    case 'auth/unauthorized-domain':
      return 'Domain ini belum terdaftar di Authorized Domains Firebase Authentication.';
    case 'auth/network-request-failed':
      return 'Koneksi internet sedang terganggu. Periksa jaringan lalu coba lagi.';
    default:
      return error instanceof Error
        ? error.message.slice(0, 180)
        : 'Gagal masuk dengan Google. Silakan coba lagi.';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [progress, setProgress] = useState<StudentProgress | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<
    'checking' | 'connected' | 'offline' | 'error'
  >('checking');
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadProfileData = useCallback(async (user: User) => {
    try {
      const data = await ensureUserAndProgress(user);
      setProfile(data.profile);
      setProgress(data.progress);
      setAuthError(null);
    } catch (err) {
      setProfile(null);
      setProgress(null);
      let msg = 'Gagal memuat profil akun dari Firestore.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          if (parsed.error) msg = parsed.error;
        } catch {
          msg = err.message;
        }
      }
      setAuthError(msg.slice(0, 220));
    }
  }, []);

  useEffect(() => {
    let active = true;
    testFirestoreConnection().then((status) => {
      if (active) setConnectionStatus(status);
    });

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setFirebaseUser(user);
      if (user) {
        await loadProfileData(user);
      } else {
        setProfile(null);
        setProgress(null);
      }
      if (active) setAuthReady(true);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadProfileData]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(translateAuthError(err));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    await firebaseSignOut(auth);
  }, []);

  const refreshUserData = useCallback(async () => {
    if (auth.currentUser) {
      await loadProfileData(auth.currentUser);
    }
  }, [loadProfileData]);

  const clearError = useCallback(() => setAuthError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      authReady,
      firebaseUser,
      profile,
      progress,
      connectionStatus,
      signingIn,
      authError,
      signInWithGoogle,
      signOut,
      refreshUserData,
      clearError,
    }),
    [
      authReady,
      firebaseUser,
      profile,
      progress,
      connectionStatus,
      signingIn,
      authError,
      signInWithGoogle,
      signOut,
      refreshUserData,
      clearError,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
