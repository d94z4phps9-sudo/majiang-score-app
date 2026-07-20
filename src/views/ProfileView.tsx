import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { ArrowLeft, Check, LogOut, User, Copy } from 'lucide-react';

const AVATAR_OPTIONS = ['🀄️', '🐉', '🐯', '🦅', '🐲', '🎯', '🎰', '🎲', '🔥', '⭐', '🍀', '💎', '🏆', '👑', '🎪', '🌟'];

export default function ProfileView({ onNavigate }: { onNavigate: (v: any) => void }) {
  const { user, updateProfile, logout } = useAuth();
  const [username, setUsername] = useState(user?.username || '');
  const [avatar, setAvatar] = useState(user?.avatar || '🀄️');
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!username.trim()) return;
    setSaving(true);
    try {
      await updateProfile({ username: username.trim(), avatar });
      setMessage('保存成功！');
      setEditing(false);
      setTimeout(() => setMessage(''), 2000);
    } catch (err: any) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    if (confirm('确定要退出登录吗？')) {
      logout();
    }
  };

  return (
    <div className="flex flex-col h-full min-h-screen bg-[#f6f8f6]">
      <header className="px-4 py-4 flex items-center border-b border-slate-100 bg-white/90 backdrop-blur-md sticky top-0 z-10">
        <button onClick={() => onNavigate('HOME')} className="p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-full transition-colors">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-lg font-bold ml-2">个人资料</h1>
      </header>

      <div className="flex-1 px-6 py-8">
        <div className="flex flex-col items-center mb-8">
          <div className="relative">
            <div className="w-24 h-24 rounded-full bg-[#11d452]/10 flex items-center justify-center text-5xl border-4 border-white shadow-lg">
              {avatar}
            </div>
            <button
              onClick={() => setEditing(!editing)}
              className="absolute -bottom-1 -right-1 bg-white rounded-full p-1.5 shadow-md border border-slate-100 hover:bg-[#11d452]/10 transition-colors"
            >
              <User size={16} className="text-slate-500" />
            </button>
          </div>
          <h2 className="text-xl font-bold mt-4">{user?.username}</h2>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-sm text-slate-500 font-mono bg-slate-100 px-3 py-1 rounded-full select-all">
              UID: {user?.uid}
            </span>
            <button
              onClick={() => {
                navigator.clipboard.writeText(user?.uid || '');
                setMessage('UID 已复制！');
                setTimeout(() => setMessage(''), 2000);
              }}
              className="p-1 text-slate-400 hover:text-[#11d452] transition-colors"
              title="复制 UID"
            >
              <Copy size={14} />
            </button>
          </div>
        </div>

        {message && (
          <p className="text-sm text-center mb-4 text-[#11d452] bg-[#11d452]/5 p-2 rounded-lg">{message}</p>
        )}

        {editing && (
          <div className="space-y-5 bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">选择头像</label>
              <div className="grid grid-cols-8 gap-2">
                {AVATAR_OPTIONS.map(emoji => (
                  <button
                    key={emoji}
                    onClick={() => setAvatar(emoji)}
                    className={`w-10 h-10 rounded-lg text-xl flex items-center justify-center transition-all ${
                      avatar === emoji ? 'bg-[#11d452]/20 ring-2 ring-[#11d452] scale-110' : 'bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">用户名</label>
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 focus:border-[#11d452] focus:ring-1 focus:ring-[#11d452] outline-none text-base"
              />
            </div>

            <button
              onClick={handleSave}
              disabled={saving || !username.trim()}
              className="w-full bg-[#11d452] text-white rounded-xl p-3 font-bold flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-50"
            >
              <Check size={18} />
              {saving ? '保存中...' : '保存'}
            </button>
          </div>
        )}

        <div className="mt-8">
          <button
            onClick={handleLogout}
            className="w-full bg-white border border-red-200 text-red-500 rounded-xl p-3 font-bold flex items-center justify-center gap-2 hover:bg-red-50 active:scale-95 transition-all"
          >
            <LogOut size={18} />
            退出登录
          </button>
        </div>
      </div>
    </div>
  );
}
