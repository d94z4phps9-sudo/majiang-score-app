import React, { useState } from 'react';
import { useAuth } from '../lib/auth';
import { ArrowLeft, UserPlus, AlertCircle } from 'lucide-react';

export default function RegisterView({ onNavigate }: { onNavigate: (v: string) => void }) {
  const { register } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password.trim()) {
      setError('请填写所有必填项');
      return;
    }
    if (username.trim().length < 2) {
      setError('用户名至少2个字符');
      return;
    }
    if (password.length < 6) {
      setError('密码至少6位');
      return;
    }
    if (password !== confirmPassword) {
      setError('两次密码输入不一致');
      return;
    }
    if (!inviteCode.trim()) {
      setError('请输入邀请码');
      return;
    }

    setLoading(true);
    try {
      await register(username.trim(), password, inviteCode.trim());
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-screen bg-[#f6f8f6]">
      <header className="px-4 py-4 flex items-center border-b border-slate-100 bg-white/90 backdrop-blur-md sticky top-0 z-10">
        <button onClick={() => onNavigate('LOGIN')} className="p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-full transition-colors">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-lg font-bold ml-2">注册账号</h1>
      </header>

      <div className="flex-1 px-6 py-8">
        <div className="w-full max-w-sm mx-auto">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 p-3 rounded-xl border border-red-200">
                <AlertCircle size={16} />
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">用户名 <span className="text-red-400">*</span></label>
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="2-20个字符"
                className="w-full p-3 rounded-xl border border-slate-200 bg-white focus:border-[#11d452] focus:ring-1 focus:ring-[#11d452] outline-none transition-colors text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">密码 <span className="text-red-400">*</span></label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="至少6位密码"
                className="w-full p-3 rounded-xl border border-slate-200 bg-white focus:border-[#11d452] focus:ring-1 focus:ring-[#11d452] outline-none transition-colors text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">确认密码 <span className="text-red-400">*</span></label>
              <input
                type="password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="再次输入密码"
                className="w-full p-3 rounded-xl border border-slate-200 bg-white focus:border-[#11d452] focus:ring-1 focus:ring-[#11d452] outline-none transition-colors text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">邀请码 <span className="text-red-400">*</span></label>
              <input
                type="text"
                value={inviteCode}
                onChange={e => setInviteCode(e.target.value.toUpperCase())}
                placeholder="请输入邀请码"
                className="w-full p-3 rounded-xl border border-slate-200 bg-white focus:border-[#11d452] focus:ring-1 focus:ring-[#11d452] outline-none transition-colors text-base tracking-widest"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#11d452] hover:bg-[#0ea640] text-white rounded-2xl p-4 font-bold text-lg shadow-lg shadow-[#11d452]/30 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <UserPlus size={20} />
              {loading ? '注册中...' : '注册'}
            </button>
          </form>

          <div className="mt-6 p-4 bg-amber-50 rounded-xl border border-amber-200">
            <p className="text-xs text-amber-700">
              💡 邀请码由系统管理员预先发放，如果没有邀请码，请联系已注册的好友获取。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
