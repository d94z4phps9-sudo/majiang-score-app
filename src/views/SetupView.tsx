import { useState, useEffect } from 'react';
import { useStore } from '../store';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { ArrowLeft, Users, Settings2, Shuffle, X, UserPlus } from 'lucide-react';
import { Position, GameMode, RemotePlayer } from '../types';

interface Friend {
  id: string;
  username: string;
  avatar: string;
}

interface PlayerSlot {
  seat: string;
  position: Position;
  player: RemotePlayer | null;
}

const SEAT_LABELS = ['东', '南', '西', '北'];
const POSITIONS: Position[] = ['EAST', 'SOUTH', 'WEST', 'NORTH'];

const createEmptySlots = (me: RemotePlayer): PlayerSlot[] => [
  { seat: '东', position: 'EAST', player: me },
  { seat: '南', position: 'SOUTH', player: null },
  { seat: '西', position: 'WEST', player: null },
  { seat: '北', position: 'NORTH', player: null },
];

export default function SetupView({ onNavigate }: { onNavigate: (v: any) => void }) {
  const { createRoom } = useStore();
  const { user } = useAuth();
  const me: RemotePlayer = { id: user!.id, username: user!.username, avatar: user!.avatar || '', position: 'EAST' };

  const [slots, setSlots] = useState<PlayerSlot[]>(createEmptySlots(me));
  const [mode, setMode] = useState<GameMode>('FAN');
  const [baseScore, setBaseScore] = useState(1);
  const [showDealerModal, setShowDealerModal] = useState(false);
  const [showFriendPicker, setShowFriendPicker] = useState<number | null>(null);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    loadFriends();
  }, []);

  const loadFriends = async () => {
    if (!user) return;
    const { data: friendships } = await supabase
      .from('friendships')
      .select('user_id, friend_id')
      .or(`user_id.eq.${user.id},friend_id.eq.${user.id}`)
      .eq('status', 'accepted');

    if (friendships) {
      const friendIds = friendships.map(f => f.user_id === user.id ? f.friend_id : f.user_id);
      if (friendIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, uid, username, avatar')
          .in('id', friendIds);
        setFriends((profiles || []) as Friend[]);
      }
    }
  };

  const selectFriend = (slotIndex: number, friend: Friend) => {
    const newSlots = [...slots];
    const position = POSITIONS[slotIndex];
    newSlots[slotIndex] = {
      ...newSlots[slotIndex],
      player: {
        id: friend.id,
        username: friend.username,
        avatar: friend.avatar,
        position,
      },
    };
    setSlots(newSlots);
    setShowFriendPicker(null);
  };

  const swapSlots = (from: number, to: number) => {
    if (from === to) return;
    const newSlots = [...slots];
    const temp = newSlots[from].player;
    newSlots[from] = { ...newSlots[from], player: newSlots[to].player };
    newSlots[to] = { ...newSlots[to], player: temp };
    setSlots(newSlots);
  };

  const handleStart = () => {
    const nullSlot = slots.find(s => !s.player);
    if (nullSlot) {
      alert('请为所有位置选择玩家');
      return;
    }
    setShowDealerModal(true);
  };

  const handleSelectDealer = async (dealerIndex: number) => {
    setCreating(true);
    try {
      const players = slots.map(s => s.player!);
      const roomId = await createRoom(players, { mode, baseScore }, dealerIndex);
      onNavigate('GAME');
    } catch (e: any) {
      alert(e.message);
    } finally {
      setCreating(false);
    }
  };

  const allSlotsFilled = slots.every(s => s.player);

  return (
    <div className="flex flex-col h-full min-h-screen bg-[#f6f8f6]">
      <header className="px-4 py-4 flex items-center border-b border-slate-100 bg-white/90 backdrop-blur-md sticky top-0 z-10">
        <button onClick={() => onNavigate('HOME')} className="p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-full transition-colors">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-lg font-bold ml-2">创建对局</h1>
      </header>

      <div className="p-6 flex-1 overflow-y-auto">
        <section className="mb-8">
          <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
            <Users size={16} /> 玩家设置
          </h2>
          <div className="space-y-3">
            {slots.map((slot, i) => (
              <div
                key={i}
                className={`flex items-center gap-3 bg-white p-3 rounded-xl border shadow-sm transition-all ${
                  i === 0 ? 'border-[#11d52] bg-[#11d452]/5' : 'border-slate-100'
                }`}
              >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold shadow-sm border shrink-0 ${
                  i === 0
                    ? 'bg-[#11d452] text-white border-[#11d452]'
                    : 'bg-slate-50 text-slate-500 border-slate-100'
                }`}>
                  {slot.seat}
                </div>
                {slot.player ? (
                  <>
                    <div className="flex-1 min-w-0 flex items-center gap-2">
                      <span className="text-lg">{slot.player.avatar || '👤'}</span>
                      <span className="font-medium truncate">{slot.player.username}</span>
                      {slot.player.id === user!.id && (
                        <span className="text-xs bg-[#11d452] text-white px-2 py-0.5 rounded-full font-medium shrink-0">我</span>
                      )}
                    </div>
                    {i !== 0 && (
                      <button
                        onClick={() => {
                          const newSlots = [...slots];
                          newSlots[i] = { ...newSlots[i], player: null };
                          setSlots(newSlots);
                        }}
                        className="p-1 text-slate-400 hover:text-red-500"
                      >
                        <X size={16} />
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    onClick={() => setShowFriendPicker(i)}
                    className="flex-1 flex items-center gap-2 text-slate-400 hover:text-[#11d452] transition-colors p-2"
                  >
                    <UserPlus size={16} />
                    <span className="text-sm">从好友列表选择</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="mb-8">
          <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
            <Settings2 size={16} /> 计分模式
          </h2>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <button
              onClick={() => setMode('FAN')}
              className={`p-4 rounded-xl border-2 text-left transition-colors ${mode === 'FAN' ? 'border-[#11d452] bg-[#11d452]/5' : 'border-slate-100 bg-white'}`}
            >
              <div className={`font-bold mb-1 ${mode === 'FAN' ? 'text-[#0ea640]' : 'text-slate-700'}`}>番数模式</div>
              <div className="text-xs text-slate-500">指数计算，需设置底分</div>
            </button>
            <button
              onClick={() => setMode('MULTIPLIER')}
              className={`p-4 rounded-xl border-2 text-left transition-colors ${mode === 'MULTIPLIER' ? 'border-[#11d452] bg-[#11d452]/5' : 'border-slate-100 bg-white'}`}
            >
              <div className={`font-bold mb-1 ${mode === 'MULTIPLIER' ? 'text-[#0ea640]' : 'text-slate-700'}`}>倍数模式</div>
              <div className="text-xs text-slate-500">线性累加，1倍=1分</div>
            </button>
          </div>
          {mode === 'FAN' && (
            <div className="bg-white p-4 rounded-xl border border-slate-100 flex items-center justify-between shadow-sm">
              <span className="font-medium text-slate-700">1番 =</span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={baseScore}
                  onChange={(e) => setBaseScore(Number(e.target.value) || 1)}
                  className="w-20 text-center rounded-lg border-slate-200 focus:border-[#11d452] focus:ring-[#11d452] font-bold text-lg"
                  min="1"
                />
                <span className="text-slate-500 font-medium">分/元</span>
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="p-6 bg-white border-t border-slate-100 pb-safe">
        <button
          onClick={handleStart}
          disabled={!allSlotsFilled || creating}
          className="w-full bg-[#11d452] hover:bg-[#0ea640] text-white rounded-2xl p-4 font-bold text-lg shadow-lg shadow-[#11d452]/30 active:scale-95 transition-transform disabled:opacity-50"
        >
          {creating ? '创建中...' : '开始对局'}
        </button>
      </div>

      {/* Friend Picker Modal */}
      {showFriendPicker !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-2xl p-6 mx-4 max-w-sm w-full shadow-xl max-h-[70vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">选择好友</h3>
              <button onClick={() => setShowFriendPicker(null)} className="p-1 rounded-full hover:bg-slate-100">
                <X size={20} className="text-slate-400" />
              </button>
            </div>
            <p className="text-sm text-slate-500 mb-4">选择一位好友填入 {slots[showFriendPicker].seat} 风位</p>

            {friends.filter(f => !slots.some(s => s.player?.id === f.id)).length === 0 ? (
              <p className="text-slate-400 text-sm py-4 text-center">没有可选择的好友了</p>
            ) : (
              <div className="space-y-2">
                {friends.filter(f => !slots.some(s => s.player?.id === f.id)).map(f => (
                  <button
                    key={f.id}
                    onClick={() => selectFriend(showFriendPicker, f)}
                    className="w-full flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:border-[#11d452] hover:bg-[#11d452]/5 transition-colors"
                  >
                    <span className="text-xl">{f.avatar || '👤'}</span>
                    <span className="font-medium">{f.username}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dealer Selection Modal */}
      {showDealerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-2xl p-6 mx-4 max-w-sm w-full shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">选择初始庄家</h3>
              <button onClick={() => setShowDealerModal(false)} className="p-1 rounded-full hover:bg-slate-100">
                <X size={20} className="text-slate-400" />
              </button>
            </div>
            <button
              onClick={() => handleSelectDealer(Math.floor(Math.random() * 4))}
              className="w-full mb-4 py-3 px-4 rounded-xl bg-[#11d452]/10 text-[#11d452] font-bold flex items-center justify-center gap-2 hover:bg-[#11d452]/20 transition-colors"
            >
              <Shuffle size={20} />
              系统随机选择
            </button>
            <div className="h-px bg-slate-100 mb-4"></div>
            <p className="text-xs text-slate-400 mb-3 text-center">或手动指定庄家</p>
            <div className="grid grid-cols-4 gap-2">
              {slots.map((slot, i) => (
                <button
                  key={i}
                  onClick={() => handleSelectDealer(i)}
                  className="flex flex-col items-center justify-center p-3 rounded-xl border-2 border-slate-100 hover:border-[#11d452] hover:bg-[#11d452]/5 transition-colors"
                >
                  <span className="text-2xl font-bold text-slate-700 mb-1">{slot.seat}</span>
                  <span className="text-xs text-slate-400 truncate w-full text-center">{slot.player?.username}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
