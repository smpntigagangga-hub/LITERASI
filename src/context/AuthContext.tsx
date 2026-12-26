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
  signOutWithReason: (reason: string) => Promise<void>;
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
  const [authError, setAuthError] = useState<string | null>(() => {
    try {
      const saved = window.sessionStorage.getItem('lq_deactivated_notice');
      if (saved) {
        window.sessionStorage.removeItem('lq_deactivated_notice');
        return saved;
      }
    } catch {
      // Abaikan bila storage tidak tersedia
    }
    return null;
  });

  const loadProfileData = useCallback(async (user: User) => {
    try {
      const data = await ensureUserAndProgress(user);
      if (!data.profile.active) {
        const lockMessage =
          'Akun Anda sedang dinonaktifkan karena pelanggaran mode fokus atau keputusan Admin. Anda tidak dapat masuk sampai Admin mengaktifkan kembali akun Anda.';
        setProfile(null);
        setProgress(null);
        setAuthError(lockMessage);
        try {
          await firebaseSignOut(auth);
        } catch {
          // Abaikan error signOut sekunder
        }
        return;
      }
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
      if (user) {
        await loadProfileData(user);
        if (active) {
          setFirebaseUser(auth.currentUser);
        }
      } else {
        setFirebaseUser(null);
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

  const signOutWithReason = useCallback(async (reason: string) => {
    try {
      window.sessionStorage.setItem('lq_deactivated_notice', reason);
    } catch {
      // Abaikan bila storage tidak tersedia
    }
    setProfile(null);
    setProgress(null);
    setFirebaseUser(null);
    setAuthError(reason);
    try {
      await firebaseSignOut(auth);
    } catch {
      // Pastikan state kembali ke halaman login meski jaringan terganggu
    }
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
      signOutWithReason,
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
      signOutWithReason,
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
