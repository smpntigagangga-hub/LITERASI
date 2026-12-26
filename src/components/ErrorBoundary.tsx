/**
 * ErrorBoundary React untuk menangkap error render dan error Firestore terstruktur
 * tanpa menampilkan layar kosong atau stack trace mentah kepada siswa.
 */
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  friendlyMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      friendlyMessage: 'Terjadi kendala saat menampilkan halaman.',
    };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = 'Terjadi kendala tak terduga saat memuat data. Silakan muat ulang halaman.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed && parsed.operationType) {
        if (String(parsed.error || '').toLowerCase().includes('permission')) {
          message =
            'Akses data belum diizinkan untuk akun ini. Pastikan kamu masuk dengan akun terverifikasi yang sesuai.';
        } else {
          message = `Permintaan data (${parsed.operationType}) gagal diselesaikan. Periksa koneksi lalu coba lagi.`;
        }
      }
    } catch {
      if (error.message) {
        message = error.message.slice(0, 180);
      }
    }
    return { hasError: true, friendlyMessage: message };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('LITERA QUEST ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen lq-ambient-canvas flex items-center justify-center p-6">
          <div className="lq-panel max-w-md w-full p-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-xl font-semibold text-slate-100">
              Halaman Perlu Dimuat Ulang
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">{this.state.friendlyMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Muat Ulang
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
