/**
 * Halaman Login LITERA QUEST — memadukan ilustrasi perpustakaan kristal
 * dengan tipografi bersih di sisi kiri dan autentikasi Google Firebase nyata.
 */
import { AlertCircle, Loader2, Mail, ShieldCheck } from 'lucide-react';
import { LiteraEmblem } from '../components/LiteraEmblem';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';
import { LQ_ASSETS } from '../data/worldCatalog';

function GoogleGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.03 21.18 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.04A7.18 7.18 0 0 1 4.65 12c0-.71.13-1.4.38-2.04V6.82H1.02A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.02 5.18l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.03 2.82 1.02 6.82l4.01 3.14c.98-2.94 3.73-5.21 6.97-5.21Z"
      />
    </svg>
  );
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'P';
}

export function LoginScreen() {
  const { signInWithGoogle, signingIn, authError, clearError, connectionStatus } = useAuth();
  const { branding } = useBranding();

  const bgSrc = branding.backgroundUrl.trim() || LQ_ASSETS.loginBg;
  const showDeveloperCard = Boolean(
    branding.developerName.trim() ||
      branding.developerBio.trim() ||
      branding.developerPhotoUrl.trim()
  );

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#0B1221] text-slate-100 flex flex-col">
      {/* Latar belakang halaman login (dapat diubah Admin) */}
      <img
        src={bgSrc}
        alt={`Latar belakang ${branding.brandName}`}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-[68%_center] select-none pointer-events-none"
      />
      {/* Gradien atmosfer untuk kontras teks tinggi di sisi kiri */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(11,18,33,0.96) 0%, rgba(11,18,33,0.88) 42%, rgba(11,18,33,0.48) 72%, rgba(11,18,33,0.32) 100%)',
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none md:hidden"
        style={{
          background:
            'linear-gradient(180deg, rgba(11,18,33,0.58) 0%, rgba(11,18,33,0.84) 52%, rgba(11,18,33,0.96) 100%)',
        }}
      />

      {/* Konten utama */}
      <main className="relative z-10 flex-1 flex flex-col justify-between max-w-6xl w-full mx-auto px-6 sm:px-10 py-8 sm:py-12">
        {/* Bar identitas atas */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <LiteraEmblem size={42} />
            <div className="leading-tight">
              <p className="font-display text-sm font-bold tracking-[0.14em] text-slate-100">
                {branding.brandName}
              </p>
              {branding.brandSubtitle && (
                <p className="text-xs text-slate-400">{branding.brandSubtitle}</p>
              )}
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-300/80 whitespace-nowrap">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            Gerbang Akun Terverifikasi
          </span>
        </header>

        {/* Hero & tombol masuk + kartu profil pengembang opsional */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 py-10 sm:py-14 animate-lq-fade">
          <section className="max-w-2xl space-y-7">
            <div className="space-y-3">
              {branding.eyebrow && (
                <p className="text-xs font-semibold tracking-[0.2em] uppercase text-cyan-300/90">
                  {branding.eyebrow}
                </p>
              )}
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[48px] font-bold tracking-[-0.025em] leading-[1.08] text-slate-50">
                {branding.heroTitleLine1 && (
                  <>
                    {branding.heroTitleLine1}
                    <br />
                  </>
                )}
                {branding.heroTitleLine2 && (
                  <>
                    {branding.heroTitleLine2}
                    <br />
                  </>
                )}
                {branding.heroTitleHighlight && (
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-blue-400 to-amber-300 sm:whitespace-nowrap">
                    {branding.heroTitleHighlight}
                  </span>
                )}
              </h1>
              {branding.heroSubtitle && (
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-md pt-1 whitespace-pre-line">
                  {branding.heroSubtitle}
                </p>
              )}
            </div>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-lg bg-red-950/75 border border-red-400/35 px-4 py-3 text-sm text-red-100 max-w-md"
              >
                <AlertCircle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
                <div className="space-y-1 flex-1">
                  <p className="leading-snug">{authError}</p>
                  <button
                    type="button"
                    onClick={clearError}
                    className="text-xs font-semibold text-red-200 underline underline-offset-2 cursor-pointer"
                  >
                    Tutup pesan
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 max-w-md">
              <button
                type="button"
                onClick={signInWithGoogle}
                disabled={signingIn}
                data-testid="google-signin-button"
                className="inline-flex items-center justify-center gap-3 h-12 px-6 rounded-xl bg-slate-50 hover:bg-white text-slate-900 font-semibold text-sm shadow-lg shadow-blue-950/40 transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {signingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                ) : (
                  <GoogleGlyph />
                )}
                <span>{signingIn ? 'Membuka Gerbang...' : 'Masuk dengan Google'}</span>
              </button>
            </div>

            {branding.helperNote && (
              <p className="text-xs text-slate-400 leading-relaxed max-w-md whitespace-pre-line">
                {branding.helperNote}
              </p>
            )}
          </section>

          {showDeveloperCard && (
            <aside
              aria-label="Profil Pengembang"
              className="w-full lg:max-w-xs rounded-2xl bg-[#0B1221]/78 backdrop-blur-md border border-slate-700/60 p-4 sm:p-5 shadow-xl shadow-slate-950/40"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-300/90 mb-3">
                Profil Pengembang
              </p>
              <div className="flex items-center gap-3.5">
                {branding.developerPhotoUrl.trim() ? (
                  <img
                    src={branding.developerPhotoUrl}
                    alt={branding.developerName || 'Foto Pengembang'}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-full object-cover border-2 border-cyan-400/55 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-gradient-to-br from-cyan-500/30 to-blue-600/30 border border-cyan-400/45 flex items-center justify-center font-display text-base font-bold text-cyan-200 shrink-0">
                    {getInitials(branding.developerName)}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-slate-50 truncate">
                    {branding.developerName || 'Pengembang'}
                  </p>
                  {branding.developerRole && (
                    <p className="text-xs text-cyan-300/90 truncate">{branding.developerRole}</p>
                  )}
                </div>
              </div>
              {branding.developerBio && (
                <p className="text-xs text-slate-300 leading-relaxed mt-3 whitespace-pre-line">
                  {branding.developerBio}
                </p>
              )}
              {branding.developerContact && (
                <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-3 pt-3 border-t border-slate-700/50">
                  <Mail className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="truncate">{branding.developerContact}</span>
                </div>
              )}
            </aside>
          )}
        </div>

        {/* Footer ringkas */}
        <footer className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-700/40 text-xs text-slate-400">
          <span>6 Dunia · 6 Kristal Pengetahuan · Pendamping Belajar LYRA</span>
          <span>
            {connectionStatus === 'connected'
              ? 'Database terhubung'
              : connectionStatus === 'checking'
                ? 'Menghubungkan gerbang data...'
                : 'Koneksi database perlu diperiksa'}
          </span>
        </footer>
      </main>
    </div>
  );
}
