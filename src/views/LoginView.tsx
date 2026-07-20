import React, { useState } from 'react';
import { useAuth } from '../lib/auth';
import { LogIn, UserPlus, AlertCircle } from 'lucide-react';

export default function LoginView({ onNavigate }: { onNavigate: (v: string) => void }) {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password.trim()) {
      setError('请填写用户名和密码');
      return;
    }
    setLoading(true);
    try {
      await login(username.trim(), password);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-screen bg-[#f6f8f6]">
      <div className="flex-1 flex flex-col items-center justify-center px-6">
        <div className="w-full max-w-sm">
          <div className="flex flex-col items-center mb-10">
            <div className="w-20 h-20 bg-[#11d452]/20 rounded-full flex items-center justify-center mb-4 border-4 border-white shadow-lg">
              <span className="text-4xl">🀄️</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">红中麻将计分</h1>
            <p className="text-slate-500 text-sm mt-1">登录你的账号</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 p-3 rounded-xl border border-red-200">
                <AlertCircle size={16} />
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">用户名</label>
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="请输入用户名"
                className="w-full p-3 rounded-xl border border-slate-200 bg-white focus:border-[#11d452] focus:ring-1 focus:ring-[#11d452] outline-none transition-colors text-base"
                autoComplete="username"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">密码</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="请输入密码"
                className="w-full p-3 rounded-xl border border-slate-200 bg-white focus:border-[#11d452] focus:ring-1 focus:ring-[#11d452] outline-none transition-colors text-base"
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#11d452] hover:bg-[#0ea640] text-white rounded-2xl p-4 font-bold text-lg shadow-lg shadow-[#11d452]/30 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <LogIn size={20} />
              {loading ? '登录中...' : '登录'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              onClick={() => onNavigate('REGISTER')}
              className="text-slate-500 hover:text-[#11d452] font-medium text-sm flex items-center justify-center gap-1 mx-auto transition-colors"
            >
              <UserPlus size={16} />
              没有账号？立即注册
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
