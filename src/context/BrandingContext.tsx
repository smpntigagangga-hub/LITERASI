/**
 * Context branding halaman login & logo global aplikasi (publicConfig/login).
 * Membaca dari Firestore sebelum login dan menyimpan cache lokal agar tampilan
 * instan tanpa berkedip.
 */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { fetchLoginBranding } from '../firebase/services';
import type { LoginBrandingConfig } from '../types/litera';

export const DEFAULT_LOGIN_BRANDING: LoginBrandingConfig = {
  brandName: 'LITERA QUEST',
  brandSubtitle: 'Platform Literasi SMP · Kelas VII–IX',
  logoUrl: '',
  backgroundUrl: '',
  eyebrow: 'The Lost World of Knowledge',
  heroTitleLine1: 'Jelajahi Dunia.',
  heroTitleLine2: 'Pecahkan Misteri.',
  heroTitleHighlight: 'Temukan Kekuatan Kata.',
  heroSubtitle:
    'Masuki enam dunia pengetahuan bersama LYRA. Kumpulkan enam kristal dengan membaca bukti, menafsirkan makna, dan menyusun alasan logis.',
  helperNote:
    'Akun baru otomatis terdaftar sebagai penjelajah (SISWA). Peran Guru dan Admin ditetapkan melalui sistem kontrol akses yang terverifikasi.',
  developerName: '',
  developerRole: 'Pengembang Aplikasi',
  developerBio: '',
  developerPhotoUrl: '',
  developerContact: '',
};

const CACHE_KEY = 'lq_login_branding_v1';

function readCachedBranding(): LoginBrandingConfig {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return DEFAULT_LOGIN_BRANDING;
    const parsed = JSON.parse(raw) as Partial<LoginBrandingConfig>;
    return { ...DEFAULT_LOGIN_BRANDING, ...parsed };
  } catch {
    return DEFAULT_LOGIN_BRANDING;
  }
}

interface BrandingContextValue {
  branding: LoginBrandingConfig;
  refreshBranding: () => Promise<void>;
}

const BrandingContext = createContext<BrandingContextValue>({
  branding: DEFAULT_LOGIN_BRANDING,
  refreshBranding: async () => {},
});

export function BrandingProvider({ children }: { children: ReactNode }) {
  const [branding, setBranding] = useState<LoginBrandingConfig>(() => readCachedBranding());

  const refreshBranding = useCallback(async () => {
    const remote = await fetchLoginBranding();
    if (!remote) return;
    const merged: LoginBrandingConfig = {
      ...DEFAULT_LOGIN_BRANDING,
      ...remote,
    };
    setBranding(merged);
    try {
      window.localStorage.setItem(CACHE_KEY, JSON.stringify({ ...merged, updatedAt: undefined }));
    } catch {
      // Abaikan jika quota localStorage penuh (tetap aktif di memori React)
    }
  }, []);

  useEffect(() => {
    void refreshBranding();
  }, [refreshBranding]);

  return (
    <BrandingContext.Provider value={{ branding, refreshBranding }}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding(): BrandingContextValue {
  return useContext(BrandingContext);
}
