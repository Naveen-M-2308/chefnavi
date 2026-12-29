import { Component } from 'react';
import { safeSessionStorage } from '../utils/safeStorage';

function isChunkLoadError(errorOrMessage) {
  const msg = typeof errorOrMessage === 'string' ? errorOrMessage : errorOrMessage?.message || '';
  return /dynamically imported module|Loading chunk|ChunkLoadError|Importing a module script failed/i.test(msg);
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '', isChunk: false };
  }

  static getDerivedStateFromError(error) {
    const message = error?.message || 'Unexpected application error.';
    return { hasError: true, message, isChunk: isChunkLoadError(message) };
  }

  componentDidCatch(error) {
    if (!isChunkLoadError(error)) return;
    try {
      const last = Number(safeSessionStorage.getItem('cn_chunk_reload') || 0);
      if (Date.now() - last > 10000) {
        safeSessionStorage.setItem('cn_chunk_reload', String(Date.now()));
        window.location.reload();
      }
    } catch { /* ignore storage errors */ }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    const handleRetry = () => {
      if (this.state.isChunk) {
        window.location.reload();
      } else {
        this.setState({ hasError: false, message: '', isChunk: false });
      }
    };
    return (
      <div style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', padding: 24 }}>
        <div className="modal" style={{ maxWidth: 440, textAlign: 'center' }}>
          <h2 style={{ margin: '0 0 8px' }}>{this.state.isChunk ? 'App Updated' : 'Something went wrong'}</h2>
          <p style={{ color: 'var(--ink-muted)', fontSize: 14, margin: '0 0 16px' }}>
            {this.state.isChunk
              ? 'A newer version of CHEFNAVI was deployed. Click Try Again to reload the latest version.'
              : this.state.message}
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleRetry}
            >
              Try Again
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => { window.location.href = '/'; }}
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }
}
