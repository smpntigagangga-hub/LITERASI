/**
 * Panel Admin "Setting Halaman Login" — mengelola logo global aplikasi & login,
 * foto latar halaman login, profil pengembang (dengan unggah foto), serta
 * seluruh kalimat pembuka pada halaman awal login.
 */
import {
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Palette,
  RotateCcw,
  Save,
  Trash2,
  Type,
  Upload,
  UserCircle2,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { LiteraEmblem } from '../../components/LiteraEmblem';
import { DEFAULT_LOGIN_BRANDING, useBranding } from '../../context/BrandingContext';
import { LQ_ASSETS, WORLD_IMAGE_PRESETS } from '../../data/worldCatalog';
import { saveLoginBranding } from '../../firebase/services';
import {
  compressImageFileToDataUrl,
  estimateDataUrlSizeKb,
  isDataUrlImage,
} from '../../lib/imageUpload';
import type { LoginBrandingConfig } from '../../types/litera';

interface LoginSettingsPanelProps {
  adminUid: string;
}

type UploadTarget = 'logoUrl' | 'backgroundUrl' | 'developerPhotoUrl';

export function LoginSettingsPanel({ adminUid }: LoginSettingsPanelProps) {
  const { branding, refreshBranding } = useBranding();
  const [form, setForm] = useState<Omit<LoginBrandingConfig, 'updatedAt'>>({
    ...DEFAULT_LOGIN_BRANDING,
    ...branding,
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<UploadTarget | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const devPhotoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm({
      brandName: branding.brandName,
      brandSubtitle: branding.brandSubtitle,
      logoUrl: branding.logoUrl,
      backgroundUrl: branding.backgroundUrl,
      eyebrow: branding.eyebrow,
      heroTitleLine1: branding.heroTitleLine1,
      heroTitleLine2: branding.heroTitleLine2,
      heroTitleHighlight: branding.heroTitleHighlight,
      heroSubtitle: branding.heroSubtitle,
      helperNote: branding.helperNote,
      developerName: branding.developerName,
      developerRole: branding.developerRole,
      developerBio: branding.developerBio,
      developerPhotoUrl: branding.developerPhotoUrl,
      developerContact: branding.developerContact,
    });
  }, [branding]);

  async function handleFileUpload(
    target: UploadTarget,
    e: ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(target);
    setFeedback(null);
    try {
      const options =
        target === 'logoUrl'
          ? { maxWidth: 320, maxHeight: 320, maxLength: 90_000, preserveTransparency: true }
          : target === 'developerPhotoUrl'
            ? { maxWidth: 400, maxHeight: 400, maxLength: 90_000, preserveTransparency: false }
            : { maxWidth: 1280, maxHeight: 720, maxLength: 210_000, preserveTransparency: false };

      const result = await compressImageFileToDataUrl(file, options);
      setForm((prev) => ({ ...prev, [target]: result.dataUrl }));
      const label =
        target === 'logoUrl'
          ? 'Logo'
          : target === 'developerPhotoUrl'
            ? 'Foto pengembang'
            : 'Foto latar';
      setFeedback({
        kind: 'ok',
        text: `${label} berhasil diunggah (${result.sizeKb} KB, ${result.width}×${result.height}px). Klik "Simpan Perubahan" untuk menerapkan ke seluruh aplikasi.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Gagal memproses gambar.',
      });
    } finally {
      setUploading(null);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await saveLoginBranding(form, adminUid);
      await refreshBranding();
      setFeedback({
        kind: 'ok',
        text: 'Pengaturan Halaman Login & logo global berhasil disimpan dan langsung aktif.',
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan halaman login.',
      });
    } finally {
      setSaving(false);
    }
  }

  function handleResetDefaults() {
    setForm({
      brandName: DEFAULT_LOGIN_BRANDING.brandName,
      brandSubtitle: DEFAULT_LOGIN_BRANDING.brandSubtitle,
      logoUrl: DEFAULT_LOGIN_BRANDING.logoUrl,
      backgroundUrl: DEFAULT_LOGIN_BRANDING.backgroundUrl,
      eyebrow: DEFAULT_LOGIN_BRANDING.eyebrow,
      heroTitleLine1: DEFAULT_LOGIN_BRANDING.heroTitleLine1,
      heroTitleLine2: DEFAULT_LOGIN_BRANDING.heroTitleLine2,
      heroTitleHighlight: DEFAULT_LOGIN_BRANDING.heroTitleHighlight,
      heroSubtitle: DEFAULT_LOGIN_BRANDING.heroSubtitle,
      helperNote: DEFAULT_LOGIN_BRANDING.helperNote,
      developerName: DEFAULT_LOGIN_BRANDING.developerName,
      developerRole: DEFAULT_LOGIN_BRANDING.developerRole,
      developerBio: DEFAULT_LOGIN_BRANDING.developerBio,
      developerPhotoUrl: DEFAULT_LOGIN_BRANDING.developerPhotoUrl,
      developerContact: DEFAULT_LOGIN_BRANDING.developerContact,
    });
    setFeedback({
      kind: 'ok',
      text: 'Formulir dikembalikan ke bawaan. Klik "Simpan Perubahan" untuk menerapkan.',
    });
  }

  const previewBg = form.backgroundUrl.trim() || LQ_ASSETS.loginBg;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Header aksi & ringkasan */}
      <section className="lq-panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-300">
            <Palette className="w-4 h-4" />
            Branding Global & Halaman Awal
          </div>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            Perubahan logo di sini otomatis mengubah logo di halaman Login, sidebar desktop, dan
            header mobile seluruh aplikasi. Data disimpan publik non-pribadi sehingga tampil
            sebelum pengguna masuk.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg border border-slate-600/80 hover:border-slate-400 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Bawaan
          </button>
          <button
            type="submit"
            disabled={saving || uploading !== null}
            className="inline-flex items-center gap-1.5 h-10 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-xs font-semibold text-slate-950 cursor-pointer whitespace-nowrap"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Simpan Perubahan
          </button>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`rounded-lg px-4 py-3 text-xs border flex items-start gap-2 ${
            feedback.kind === 'ok'
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-100'
              : 'bg-red-950/50 border-red-500/40 text-red-100'
          }`}
        >
          {feedback.kind === 'ok' && <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Pratinjau mini langsung halaman Login */}
      <section className="lq-panel overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-700/50 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-200">Pratinjau Langsung Halaman Login</span>
          <span className="text-[11px] text-slate-400">Menyesuaikan saat Anda mengetik</span>
        </div>
        <div className="relative min-h-[240px] sm:min-h-[260px] bg-[#0B1221] overflow-hidden p-5 sm:p-7 flex flex-col justify-between gap-4">
          <img
            src={previewBg}
            alt="Pratinjau latar belakang login"
            className="absolute inset-0 w-full h-full object-cover object-[68%_center] pointer-events-none select-none"
            referrerPolicy="no-referrer"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(95deg, rgba(11,18,33,0.96) 0%, rgba(11,18,33,0.86) 48%, rgba(11,18,33,0.4) 100%)',
            }}
          />
          <div className="relative z-10 flex items-center gap-2.5">
            <LiteraEmblem size={34} srcOverride={form.logoUrl} />
            <div className="leading-tight">
              <p className="font-display text-xs font-bold tracking-[0.14em] text-slate-100">
                {form.brandName || 'LITERA QUEST'}
              </p>
              <p className="text-[10px] text-slate-300">{form.brandSubtitle}</p>
            </div>
          </div>

          <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-md">
              {form.eyebrow && (
                <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-cyan-300">
                  {form.eyebrow}
                </p>
              )}
              <p className="font-display text-lg sm:text-xl font-bold leading-tight text-slate-50">
                {form.heroTitleLine1}
                {form.heroTitleLine1 && <br />}
                {form.heroTitleLine2}
                {form.heroTitleLine2 && <br />}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-blue-400 to-amber-300">
                  {form.heroTitleHighlight}
                </span>
              </p>
              {form.heroSubtitle && (
                <p className="text-[11px] text-slate-300 line-clamp-2">{form.heroSubtitle}</p>
              )}
            </div>

            {(form.developerName || form.developerPhotoUrl || form.developerBio) && (
              <div className="rounded-xl bg-[#0B1221]/82 border border-slate-700/70 p-3 flex items-center gap-2.5 max-w-[230px]">
                {form.developerPhotoUrl ? (
                  <img
                    src={form.developerPhotoUrl}
                    alt={form.developerName || 'Pengembang'}
                    className="w-10 h-10 rounded-full object-cover border border-cyan-400/50 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-xs font-bold text-cyan-200 shrink-0">
                    {(form.developerName || 'P').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-100 truncate">
                    {form.developerName || 'Pengembang'}
                  </p>
                  <p className="text-[10px] text-cyan-300 truncate">{form.developerRole}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Logo Aplikasi & Login */}
        <section className="lq-panel p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-cyan-300" />
            <h2 className="font-display text-base font-semibold text-slate-50">
              Logo Login & Aplikasi
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-xl bg-[#0B1221] border border-slate-700/70 flex items-center justify-center shrink-0">
              <LiteraEmblem size={56} srcOverride={form.logoUrl} />
            </div>
            <div className="space-y-2 flex-1 min-w-0">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleFileUpload('logoUrl', e)}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={uploading === 'logoUrl'}
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
                >
                  {uploading === 'logoUrl' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  Unggah Logo
                </button>
                {form.logoUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, logoUrl: '' }))}
                    className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-slate-600 hover:border-red-400/60 text-xs text-slate-300 hover:text-red-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Pakai Emblem Bawaan
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                JPG/PNG/WebP transparan disarankan. Logo dikompresi otomatis (
                {isDataUrlImage(form.logoUrl)
                  ? `saat ini ${estimateDataUrlSizeKb(form.logoUrl)} KB`
                  : 'maks ~68 KB'}
                ).
              </p>
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Atau URL Logo (HTTPS)</span>
            <input
              type="text"
              placeholder="https://contoh.com/logo.png (kosongkan untuk emblem bawaan)"
              value={isDataUrlImage(form.logoUrl) ? '' : form.logoUrl}
              onChange={(e) => setForm((p) => ({ ...p, logoUrl: e.target.value }))}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-xs text-slate-100"
            />
          </label>
        </section>

        {/* 2. Profil Pengembang + Unggah Foto */}
        <section className="lq-panel p-5 space-y-4">
          <div className="flex items-center gap-2">
            <UserCircle2 className="w-4 h-4 text-cyan-300" />
            <h2 className="font-display text-base font-semibold text-slate-50">
              Profil Pengembang
            </h2>
          </div>

          <div className="flex items-center gap-4">
            {form.developerPhotoUrl ? (
              <img
                src={form.developerPhotoUrl}
                alt={form.developerName || 'Foto Pengembang'}
                className="w-16 h-16 rounded-full object-cover border-2 border-cyan-400/60 shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-[#0B1221] border border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                <UserCircle2 className="w-8 h-8" />
              </div>
            )}
            <div className="space-y-2 flex-1 min-w-0">
              <input
                ref={devPhotoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleFileUpload('developerPhotoUrl', e)}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={uploading === 'developerPhotoUrl'}
                  onClick={() => devPhotoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
                >
                  {uploading === 'developerPhotoUrl' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  Unggah Foto Pengembang
                </button>
                {form.developerPhotoUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, developerPhotoUrl: '' }))}
                    className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-slate-600 hover:border-red-400/60 text-xs text-slate-300 hover:text-red-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                Kartu profil pengembang tampil otomatis di halaman Login jika nama, foto, atau bio diisi.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Nama Pengembang</span>
              <input
                type="text"
                maxLength={80}
                placeholder="Contoh: Indra Wijaya Kusuma"
                value={form.developerName}
                onChange={(e) => setForm((p) => ({ ...p, developerName: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-xs text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Peran / Instansi</span>
              <input
                type="text"
                maxLength={100}
                placeholder="Guru Bahasa Indonesia · SMP ..."
                value={form.developerRole}
                onChange={(e) => setForm((p) => ({ ...p, developerRole: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-xs text-slate-100"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Bio Singkat</span>
            <textarea
              rows={2}
              maxLength={400}
              placeholder="Ceritakan singkat tentang pembuat atau tujuan aplikasi..."
              value={form.developerBio}
              onChange={(e) => setForm((p) => ({ ...p, developerBio: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1221] border border-slate-700 text-xs text-slate-100 resize-y"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Kontak Opsional (Email / Media Sosial)</span>
            <input
              type="text"
              maxLength={120}
              placeholder="Contoh: email@sekolah.sch.id"
              value={form.developerContact}
              onChange={(e) => setForm((p) => ({ ...p, developerContact: e.target.value }))}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-xs text-slate-100"
            />
          </label>
        </section>
      </div>

      {/* 3. Foto Latar Halaman Login */}
      <section className="lq-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-cyan-300" />
            <h2 className="font-display text-base font-semibold text-slate-50">
              Foto Latar Halaman Login
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={bgInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void handleFileUpload('backgroundUrl', e)}
            />
            <button
              type="button"
              disabled={uploading === 'backgroundUrl'}
              onClick={() => bgInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
            >
              {uploading === 'backgroundUrl' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              Unggah Foto Latar
            </button>
            {form.backgroundUrl && (
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, backgroundUrl: '' }))}
                className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-slate-600 hover:border-red-400/60 text-xs text-slate-300 hover:text-red-200 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Latar Bawaan
              </button>
            )}
          </div>
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-slate-300">Atau URL Foto Latar (HTTPS)</span>
          <input
            type="text"
            placeholder="Kosongkan untuk menggunakan ilustrasi perpustakaan kristal bawaan"
            value={isDataUrlImage(form.backgroundUrl) ? '' : form.backgroundUrl}
            onChange={(e) => setForm((p) => ({ ...p, backgroundUrl: e.target.value }))}
            className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-xs text-slate-100"
          />
        </label>

        <div className="space-y-2">
          <p className="text-xs text-slate-400">Atau pilih ilustrasi preset dunia:</p>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {WORLD_IMAGE_PRESETS.map((preset) => {
              const active = form.backgroundUrl === preset.url;
              return (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, backgroundUrl: preset.url }))}
                  className={`relative rounded-lg overflow-hidden border transition-all cursor-pointer aspect-video ${
                    active
                      ? 'border-cyan-400 ring-2 ring-cyan-400/40'
                      : 'border-slate-700 hover:border-slate-500'
                  }`}
                  title={preset.label}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Kalimat Halaman Awal Login */}
      <section className="lq-panel p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Type className="w-4 h-4 text-cyan-300" />
          <h2 className="font-display text-base font-semibold text-slate-50">
            Kalimat di Halaman Awal Login
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Nama Aplikasi (tampil di Login & Sidebar)</span>
            <input
              type="text"
              required
              maxLength={60}
              value={form.brandName}
              onChange={(e) => setForm((p) => ({ ...p, brandName: e.target.value }))}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Subjudul Identitas</span>
            <input
              type="text"
              maxLength={100}
              value={form.brandSubtitle}
              onChange={(e) => setForm((p) => ({ ...p, brandSubtitle: e.target.value }))}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100"
            />
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs text-slate-300">Tagline Atas (Eyebrow)</span>
            <input
              type="text"
              maxLength={80}
              value={form.eyebrow}
              onChange={(e) => setForm((p) => ({ ...p, eyebrow: e.target.value }))}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Judul Utama — Baris 1</span>
            <input
              type="text"
              maxLength={80}
              value={form.heroTitleLine1}
              onChange={(e) => setForm((p) => ({ ...p, heroTitleLine1: e.target.value }))}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Judul Utama — Baris 2</span>
            <input
              type="text"
              maxLength={80}
              value={form.heroTitleLine2}
              onChange={(e) => setForm((p) => ({ ...p, heroTitleLine2: e.target.value }))}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100"
            />
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs text-slate-300">Judul Utama — Baris Sorotan (Gradien)</span>
            <input
              type="text"
              maxLength={80}
              value={form.heroTitleHighlight}
              onChange={(e) => setForm((p) => ({ ...p, heroTitleHighlight: e.target.value }))}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100"
            />
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs text-slate-300">Paragraf Sambutan</span>
            <textarea
              rows={3}
              maxLength={400}
              value={form.heroSubtitle}
              onChange={(e) => setForm((p) => ({ ...p, heroSubtitle: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100 resize-y"
            />
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs text-slate-300">Catatan Bawah Tombol Login</span>
            <textarea
              rows={2}
              maxLength={400}
              value={form.helperNote}
              onChange={(e) => setForm((p) => ({ ...p, helperNote: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1221] border border-slate-700 text-xs text-slate-100 resize-y"
            />
          </label>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving || uploading !== null}
            className="inline-flex items-center gap-2 h-11 px-6 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-xs font-semibold text-slate-950 cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Simpan Pengaturan Halaman Login
          </button>
        </div>
      </section>
    </form>
  );
}
