import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { ArrowLeft, Search, UserPlus, UserCheck, UserX, Clock, Users, X } from 'lucide-react';

interface Friend {
  id: string;
  uid: string;
  username: string;
  avatar: string;
  friends_since?: number;
}

interface FriendRequest {
  friendship_id: string;
  id: string;
  uid: string;
  username: string;
  avatar: string;
  created_at: number;
}

interface SearchResult {
  id: string;
  uid: string;
  username: string;
  avatar: string;
}

export default function FriendsView({ onNavigate }: { onNavigate: (v: string) => void }) {
  const { user: me } = useAuth();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [activeTab, setActiveTab] = useState<'friends' | 'requests'>('friends');
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadFriends();
  }, []);

  const loadFriends = async () => {
    if (!me) return;
    // Get accepted friends
    const { data: friendsData } = await supabase
      .from('friendships')
      .select('id, user_id, friend_id, status')
      .or(`user_id.eq.${me.id},friend_id.eq.${me.id}`)
      .eq('status', 'accepted');

    if (friendsData) {
      const friendIds = friendsData.map(f => f.user_id === me.id ? f.friend_id : f.user_id);
      if (friendIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, uid, username, avatar')
          .in('id', friendIds);
        setFriends((profiles || []) as Friend[]);
      } else {
        setFriends([]);
      }
    }

    // Get pending requests sent TO me
    const { data: reqData } = await supabase
      .from('friendships')
      .select('id, user_id, status')
      .eq('friend_id', me.id)
      .eq('status', 'pending');

    if (reqData) {
      const reqUserIds = reqData.map(r => r.user_id);
      if (reqUserIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, uid, username, avatar')
          .in('id', reqUserIds);
        setRequests((profiles || []).map((p: any) => ({
          friendship_id: reqData.find(r => r.user_id === p.id)!.id,
          ...p,
          created_at: Date.now(),
        })));
      } else {
        setRequests([]);
      }
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim() || !me) return;
    setSearching(true);
    // Search by username (contains) OR uid (exact match)
    const { data } = await supabase
      .from('profiles')
      .select('id, uid, username, avatar')
      .or(`username.ilike.%${searchQuery.trim()}%,uid.eq.${searchQuery.trim()}`)
      .neq('id', me.id)
      .limit(20);
    setSearchResults((data || []) as SearchResult[]);
    setSearching(false);
  };

  const sendRequest = async (friendId: string) => {
    if (!me) return;
    try {
      setMessage('');
      // Check existing
      const { data: existing } = await supabase
        .from('friendships')
        .select('*')
        .or(`and(user_id.eq.${me.id},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${me.id})`)
        .maybeSingle();

      if (existing) {
        if (existing.status === 'accepted') {
          setMessage('已经是好友了');
          return;
        }
        if (existing.user_id === me.id) {
          setMessage('已发送过好友请求，等待对方同意');
          return;
        }
        // They already sent me a request, auto-accept
        if (existing.user_id === friendId) {
          await supabase.from('friendships').update({ status: 'accepted' }).eq('id', existing.id);
          setMessage('你们已是好友！');
          loadFriends();
          return;
        }
      }

      const { error } = await supabase.from('friendships').insert({
        user_id: me.id,
        friend_id: friendId,
        status: 'pending',
        created_at: Date.now(),
      });

      if (error) {
        setMessage(error.message);
      } else {
        setMessage('好友请求已发送');
        setSearchQuery('');
        setSearchResults([]);
        loadFriends();
      }
    } catch (err: any) {
      setMessage(err.message);
    }
  };

  const acceptRequest = async (requestId: string) => {
    await supabase.from('friendships').update({ status: 'accepted' }).eq('id', requestId);
    loadFriends();
  };

  const rejectRequest = async (requestId: string) => {
    await supabase.from('friendships').delete().eq('id', requestId);
    loadFriends();
  };

  const removeFriend = async (friendId: string) => {
    if (!confirm('确认删除该好友？') || !me) return;
    await supabase
      .from('friendships')
      .delete()
      .or(`and(user_id.eq.${me.id},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${me.id})`);
    loadFriends();
  };

  return (
    <div className="flex flex-col h-full min-h-screen bg-[#f6f8f6]">
      <header className="px-4 py-4 flex items-center border-b border-slate-100 bg-white/90 backdrop-blur-md sticky top-0 z-10">
        <button onClick={() => onNavigate('HOME')} className="p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-full transition-colors">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-lg font-bold ml-2">好友</h1>
      </header>

      <div className="px-4 py-3">
        <div className="flex gap-2">
          <div className="flex-1 relative">
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              placeholder="搜索用户名或 UID 添加好友"
              className="w-full p-3 pl-10 rounded-xl border border-slate-200 bg-white focus:border-[#11d452] focus:ring-1 focus:ring-[#11d452] outline-none text-sm"
            />
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
          <button
            onClick={handleSearch}
            disabled={searching || !searchQuery.trim()}
            className="px-4 rounded-xl bg-[#11d452] text-white font-bold text-sm active:scale-95 transition-all disabled:opacity-50"
          >
            搜索
          </button>
        </div>

        {message && (
          <p className="text-sm mt-2 text-slate-500 bg-slate-50 p-2 rounded-lg">{message}</p>
        )}

        {searchResults.length > 0 && (
          <div className="mt-3 space-y-2">
            {searchResults.map(r => (
              <div key={r.id} className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-100">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-sm font-bold text-slate-500 shrink-0">
                    {r.username.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <span className="font-medium block truncate">{r.username}</span>
                    <span className="text-xs text-slate-400 font-mono">UID: {r.uid}</span>
                  </div>
                </div>
                <button
                  onClick={() => sendRequest(r.id)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#11d452] text-white text-sm font-medium active:scale-95 transition-all shrink-0 ml-2"
                >
                  <UserPlus size={14} /> 添加
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="px-4 flex border-b border-slate-100">
        <button onClick={() => setActiveTab('friends')} className={`flex items-center gap-2 py-3 px-4 text-sm font-bold border-b-2 transition-colors ${activeTab === 'friends' ? 'border-[#11d452] text-[#11d452]' : 'border-transparent text-slate-400'}`}>
          <Users size={16} /> 我的好友 ({friends.length})
        </button>
        <button onClick={() => setActiveTab('requests')} className={`flex items-center gap-2 py-3 px-4 text-sm font-bold border-b-2 transition-colors ${activeTab === 'requests' ? 'border-[#11d452] text-[#11d452]' : 'border-transparent text-slate-400'}`}>
          <Clock size={16} /> 好友请求 ({requests.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3">
        {activeTab === 'friends' && (
          <div className="space-y-2">
            {friends.length === 0 && (
              <div className="text-center text-slate-400 text-sm py-8">还没有好友，搜索用户名或 UID 添加吧！</div>
            )}
            {friends.map(f => (
              <div key={f.id} className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-100">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#11d452]/10 flex items-center justify-center text-sm font-bold text-[#11d452] shrink-0">
                    {f.username.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <span className="font-medium block truncate">{f.username}</span>
                    <span className="text-xs text-slate-400 font-mono">UID: {f.uid}</span>
                  </div>
                </div>
                <button onClick={() => removeFriend(f.id)} className="p-2 text-slate-400 hover:text-red-500 transition-colors shrink-0">
                  <UserX size={18} />
                </button>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'requests' && (
          <div className="space-y-2">
            {requests.length === 0 && (
              <div className="text-center text-slate-400 text-sm py-8">暂无待处理的好友请求</div>
            )}
            {requests.map(r => (
              <div key={r.id} className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-100">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center text-sm font-bold text-amber-600 shrink-0">
                    {r.username.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <span className="font-medium block truncate">{r.username}</span>
                    <p className="text-xs text-slate-400">UID: {r.uid} · 请求添加你为好友</p>
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => acceptRequest(r.friendship_id)} className="p-2 rounded-lg bg-[#11d452] text-white active:scale-95 transition-all">
                    <UserCheck size={16} />
                  </button>
                  <button onClick={() => rejectRequest(r.friendship_id)} className="p-2 rounded-lg bg-red-50 text-red-500 active:scale-95 transition-all">
                    <X size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
