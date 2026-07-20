import { Component, ReactNode } from 'react';

interface Props { children: ReactNode; }
interface State { hasError: boolean; error: string; stack: string; }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: '', stack: '' };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error: error.message || '未知错误', stack: error.stack || '' };
  }

  componentDidCatch(error: Error, info: any) {
    console.error('🛑 错误详情:', error.message);
    console.error('🛑 组件栈:', info?.componentStack);
    console.error('🛑 完整堆栈:', error.stack);
  }

  handleClearAll = () => {
    try { localStorage.clear(); } catch {}
    try { sessionStorage.clear(); } catch {}
    window.location.href = window.location.origin + '/?t=' + Date.now();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f6f8f6] p-4 flex items-start justify-center pt-16">
          <div className="w-full max-w-sm">
            <div className="text-center mb-6">
              <div className="text-5xl mb-3">🀄️</div>
              <h2 className="text-xl font-bold text-slate-800 mb-1">页面加载异常</h2>
              <p className="text-sm text-slate-500">请截图发送给开发者排查</p>
            </div>

            <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-4">
              <p className="text-xs font-bold text-red-600 mb-1">错误信息：</p>
              <p className="text-sm text-red-700 break-all leading-relaxed">{this.state.error}</p>
            </div>

            {this.state.stack && (
              <details className="mb-4">
                <summary className="text-xs text-slate-400 cursor-pointer">技术详情</summary>
                <pre className="text-[10px] text-slate-400 mt-2 bg-slate-50 p-2 rounded-lg overflow-auto max-h-40 whitespace-pre-wrap">{this.state.stack}</pre>
              </details>
            )}

            <button
              onClick={this.handleClearAll}
              className="w-full py-3.5 bg-[#11d452] text-white rounded-xl font-bold text-base active:scale-95 transition-all shadow-lg shadow-[#11d452]/20"
            >
              清除缓存并重试
            </button>
            <p className="text-xs text-slate-400 text-center mt-3">
              将清除登录状态，重新开始
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
