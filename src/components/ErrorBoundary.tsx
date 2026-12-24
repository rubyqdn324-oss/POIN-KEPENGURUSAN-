import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'Terjadi kesalahan saat memproses data.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed?.error) {
        if (parsed.error.toLowerCase().includes('insufficient permissions')) {
          readable = 'Akses ditolak. Pastikan Anda masuk dengan akun Google yang terverifikasi dan memiliki izin.';
        } else {
          readable = parsed.error;
        }
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-cream-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-cream-200 rounded-xl p-6 text-center">
            <div className="w-11 h-11 rounded-lg bg-red-50 text-red-700 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h1 className="text-lg font-semibold text-cream-900">Terjadi Kendala Aplikasi</h1>
            <p className="text-sm text-cream-600 mt-2 leading-relaxed">{this.state.message}</p>
            <button
              onClick={this.handleReload}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-burgundy-700 text-white rounded-lg hover:bg-burgundy-800 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
