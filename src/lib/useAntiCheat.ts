/**
 * Hook Anti-Cheating lintas perangkat (Laptop Windows/macOS, Tablet iPadOS/Android,
 * dan HP iOS Safari/Android Chrome).
 *
 * Menggunakan kombinasi event visibilitychange, blur (dengan cooldown anti-double-count),
 * pagehide (iOS Safari), serta pemblokiran copy/cut/contextmenu/shortcut devtools.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseAntiCheatOptions {
  enabled: boolean;
  maxWarnings: number;
  autoLock: boolean;
  onViolation?: (nextCount: number, reason: string, locked: boolean) => void;
  onBlockedAction?: (label: string) => void;
}

export interface AntiCheatState {
  warnings: number;
  locked: boolean;
  showWarningModal: boolean;
  lastReason: string | null;
  actionNotice: string | null;
  dismissWarning: () => void;
  resetAntiCheat: () => void;
}

const VIOLATION_COOLDOWN_MS = 1200;

export function useAntiCheat({
  enabled,
  maxWarnings,
  autoLock,
  onViolation,
  onBlockedAction,
}: UseAntiCheatOptions): AntiCheatState {
  const [warnings, setWarnings] = useState(0);
  const [locked, setLocked] = useState(false);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [lastReason, setLastReason] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const lastViolationTsRef = useRef(0);
  const warningsRef = useRef(0);
  const lockedRef = useRef(false);
  const noticeTimerRef = useRef<number | null>(null);
  const onViolationRef = useRef(onViolation);
  const onBlockedActionRef = useRef(onBlockedAction);

  useEffect(() => {
    onViolationRef.current = onViolation;
    onBlockedActionRef.current = onBlockedAction;
  }, [onViolation, onBlockedAction]);

  const showTempNotice = useCallback((label: string) => {
    setActionNotice(label);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setActionNotice(null);
    }, 2800);
    onBlockedActionRef.current?.(label);
  }, []);

  const triggerViolation = useCallback(
    (reason: string) => {
      if (!enabled || lockedRef.current) return;
      const now = Date.now();
      // Cooldown mencegah satu aksi pindah tab memicu blur + visibilitychange secara ganda
      if (now - lastViolationTsRef.current < VIOLATION_COOLDOWN_MS) {
        return;
      }
      lastViolationTsRef.current = now;

      const nextCount = warningsRef.current + 1;
      warningsRef.current = nextCount;
      setWarnings(nextCount);
      setLastReason(reason);

      const shouldLock = autoLock && nextCount >= Math.max(1, maxWarnings);
      if (shouldLock) {
        lockedRef.current = true;
        setLocked(true);
      }
      setShowWarningModal(true);
      onViolationRef.current?.(nextCount, reason, shouldLock);
    },
    [enabled, autoLock, maxWarnings]
  );

  useEffect(() => {
    if (!enabled) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        triggerViolation('Terdeteksi berpindah tab, aplikasi, atau mengunci layar perangkat.');
      }
    };

    const handleWindowBlur = () => {
      // Pada beberapa browser mobile, blur juga muncul saat native dropdown (<select>) dibuka.
      // Abaikan jika elemen aktif adalah <select>, <input>, atau <textarea>.
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'select' || tag === 'input' || tag === 'textarea') {
        return;
      }
      triggerViolation('Fokus halaman misi terputus (jendela atau aplikasi lain dibuka).');
    };

    const handlePageHide = () => {
      triggerViolation('Halaman misi ditinggalkan sementara pada browser.');
    };

    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || target.isContentEditable;
    };

    const handleCopyOrCut = (e: ClipboardEvent) => {
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
      showTempNotice('Menyalin teks bacaan dinonaktifkan selama mode fokus misi.');
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
      showTempNotice('Menu klik kanan / tekan lama dinonaktifkan selama misi berlangsung.');
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const isCopyShortcut = mod && (key === 'c' || key === 'x' || key === 'u' || key === 'p');
      const isInspectShortcut =
        e.key === 'F12' || (mod && e.shiftKey && (key === 'i' || key === 'j' || key === 'c'));

      if ((isCopyShortcut && !isEditableTarget(e.target)) || isInspectShortcut) {
        e.preventDefault();
        showTempNotice('Pintasan tersebut dibatasi selama mode fokus misi.');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('copy', handleCopyOrCut);
    document.addEventListener('cut', handleCopyOrCut);
    document.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('copy', handleCopyOrCut);
      document.removeEventListener('cut', handleCopyOrCut);
      document.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown);
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, [enabled, triggerViolation, showTempNotice]);

  const dismissWarning = useCallback(() => {
    setShowWarningModal(false);
  }, []);

  const resetAntiCheat = useCallback(() => {
    warningsRef.current = 0;
    lockedRef.current = false;
    lastViolationTsRef.current = 0;
    setWarnings(0);
    setLocked(false);
    setShowWarningModal(false);
    setLastReason(null);
    setActionNotice(null);
  }, []);

  return {
    warnings,
    locked,
    showWarningModal,
    lastReason,
    actionNotice,
    dismissWarning,
    resetAntiCheat,
  };
}
