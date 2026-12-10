import { Component, type ReactNode } from 'react';

/** Shows a short message instead of a blank page when a screen crashes. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('Screen crashed:', error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
        <div className="max-w-md bg-white border border-slate-200 rounded-2xl p-6 space-y-3 shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">Something went wrong on this screen</h1>
          <p className="text-sm text-slate-600">
            Your drawing was not changed or uploaded. Reload the page and try again. If it happens again, tell us which file you used.
          </p>
          <p className="text-xs font-mono text-slate-500 break-words">{this.state.error.message.slice(0, 200)}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#12111A] hover:bg-[#2563EB] rounded-lg cursor-pointer"
          >
            Reload
          </button>
        </div>
      </div>
    );
  }
}
