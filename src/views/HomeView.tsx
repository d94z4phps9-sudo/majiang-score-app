import { useState, useEffect, useRef } from 'react';
import { useStore } from '../store';
import { useAuth } from '../lib/auth';
import { Play, History, Users, Trophy, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function HomeView({ onNavigate, onOpenRoom }: { onNavigate: (v: any) => void, onOpenRoom: (id: string) => void }) {
  const { state, enterRoom, finishedNotification, clearFinishedNotification } = useStore();
  const { user } = useAuth();
  const [showEndModal, setShowEndModal] = useState(false);
  const [endInfo, setEndInfo] = useState<{ roomId: string; winnerName: string; winnerScore: number } | null>(null);
  const lastNotifRef = useRef<string | null>(null);

  // 直接读 store 里的雀神数据
  useEffect(() => {
    if (!finishedNotification) return;
    if (lastNotifRef.current === finishedNotification.roomId) return;
    lastNotifRef.current = finishedNotification.roomId;

    setEndInfo({
      roomId: finishedNotification.roomId,
      winnerName: finishedNotification.winnerName,
      winnerScore: finishedNotification.winnerScore,
    });
    setShowEndModal(true);
    clearFinishedNotification();
  }, [finishedNotification, clearFinishedNotification]);

  const finishedRooms = state.rooms.filter(r => r.isFinished);

  let totalScore = 0;
  let wins = 0;
  let totalRounds = 0;

  finishedRooms.forEach(room => {
    let roomScore = 0;
    room.rounds.forEach(round => {
      if (!round.isFinished) return;
      totalRounds++;
      let roundScore = 0;
      round.actions.forEach(a => {
        const changes = typeof a.scoreChanges === 'string' ? JSON.parse(a.scoreChanges as string) : a.scoreChanges;
        if (changes && changes[user!.id]) {
          roundScore += changes[user!.id];
        }
      });
      roomScore += roundScore;
      if (roundScore > 0) wins++;
    });
    totalScore += roomScore;
  });

  const winRate = totalRounds > 0 ? Math.round((wins / totalRounds) * 100) : 0;

  const activeRoom = state.rooms.find(r => !r.isFinished);

  return (
    <div className="flex flex-col h-full min-h-screen bg-[#f6f8f6]">
      <header className="px-6 pt-12 pb-4 flex items-center justify-between">
        <button onClick={() => onNavigate('PROFILE')} className="flex items-center gap-2">
          <div className="w-8 h-8 bg-[#11d452] rounded-lg flex items-center justify-center text-white font-bold text-base">
            {user?.avatar || user?.username?.charAt(0) || '中'}
          </div>
          <h1 className="text-xl font-bold tracking-tight">{user?.username || '红中麻将计分'}</h1>
        </button>
        <button
          onClick={() => onNavigate('FRIENDS')}
          className="w-10 h-10 flex items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-[#11d452]/10 hover:text-[#11d452] transition-colors"
        >
          <Users size={20} />
        </button>
      </header>

      <div className="p-6 flex flex-col items-center">
        <div className="w-24 h-24 bg-[#11d452]/20 rounded-full flex items-center justify-center mb-4 border-4 border-white shadow-lg">
          <span className="text-4xl">{user?.avatar || '🀄️'}</span>
        </div>
        <h2 className="text-2xl font-bold mb-1">欢迎回来，{user?.username}</h2>
        <p className="text-slate-500 text-sm font-medium">今天手气如何？来一局红中吗！</p>
      </div>

      <div className="px-6 mb-6">
        {activeRoom ? (
          <button
            onClick={() => {
              enterRoom(activeRoom.id);
              onNavigate('GAME');
            }}
            className="w-full bg-[#11d452] hover:bg-[#0ea640] text-white rounded-2xl p-4 flex items-center justify-center gap-2 shadow-lg shadow-[#11d452]/30 transition-transform active:scale-95"
          >
            <Play fill="currentColor" size={24} />
            <span className="text-lg font-bold">继续当前对局</span>
          </button>
        ) : (
          <button
            onClick={() => onNavigate('SETUP')}
            className="w-full bg-[#11d452] hover:bg-[#0ea640] text-white rounded-2xl p-4 flex items-center justify-center gap-2 shadow-lg shadow-[#11d452]/30 transition-transform active:scale-95"
          >
            <Play fill="currentColor" size={24} />
            <span className="text-lg font-bold">开始新对局</span>
          </button>
        )}
      </div>

      <div className="px-6 grid grid-cols-2 gap-4 mb-8">
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center">
          <span className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-1">总胜率</span>
          <div className="flex items-end gap-1">
            <span className="text-2xl font-bold">{winRate}</span>
            <span className="text-sm font-bold text-[#11d452] mb-1">%</span>
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center">
          <span className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-1">总积分</span>
          <div className="flex items-end gap-1">
            <span className={`text-2xl font-bold ${totalScore >= 0 ? 'text-[#11d452]' : 'text-red-500'}`}>
              {totalScore > 0 ? '+' : ''}{totalScore}
            </span>
          </div>
        </div>
      </div>

      <div className="px-6 flex-1">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold flex items-center gap-2">
            <History size={20} className="text-[#11d452]" />
            最近对局
          </h3>
          <button onClick={() => onNavigate('HISTORY')} className="text-sm text-slate-500 hover:text-[#11d452] font-medium">查看全部</button>
        </div>

        <div className="space-y-3 pb-24">
          {finishedRooms.slice(0, 3).map(room => {
            let myScore = 0;
            room.rounds.forEach(round => {
              round.actions.forEach(a => {
                const changes = typeof a.scoreChanges === 'string' ? JSON.parse(a.scoreChanges as string) : a.scoreChanges;
                if (changes && changes[user!.id]) myScore += changes[user!.id];
              });
            });

            return (
              <div
                key={room.id}
                onClick={() => onOpenRoom(room.id)}
                className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center justify-between cursor-pointer active:scale-95 transition-transform relative overflow-hidden"
              >
                <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${myScore > 0 ? 'bg-[#11d452]' : myScore < 0 ? 'bg-red-400' : 'bg-slate-300'}`}></div>
                <div className="flex flex-col gap-1 pl-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">好友局 - {room.rounds.length - 1}局</span>
                    <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-medium">
                      {new Date(room.createdAt || room.created_at || 0).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 truncate w-40">
                    {room.players.map(p => p.username).join(', ')}
                  </div>
                </div>
                <div className="flex flex-col items-end">
                  <span className={`text-lg font-bold ${myScore > 0 ? 'text-[#11d452]' : myScore < 0 ? 'text-red-400' : 'text-slate-400'}`}>
                    {myScore > 0 ? '+' : ''}{myScore}
                  </span>
                  {myScore > 0 && <span className="text-[10px] text-slate-400 font-medium bg-slate-100 px-2 py-0.5 rounded-full mt-0.5">大赢家</span>}
                </div>
              </div>
            );
          })}
          {finishedRooms.length === 0 && (
            <div className="text-center text-slate-400 text-sm py-8">暂无对局记录</div>
          )}
        </div>
      </div>

      {/* 结束对局通知弹窗 */}
      <AnimatePresence>
        {showEndModal && endInfo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50" onClick={() => setShowEndModal(false)} />
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }}
              className="relative bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl text-center">
              <button onClick={() => setShowEndModal(false)} className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
              <div className="text-6xl mb-4">🏆</div>
              <h2 className="text-xl font-bold text-slate-800 mb-1">对局已结束</h2>
              <p className="text-slate-500 text-sm mb-4">恭喜雀神诞生！</p>
              <div className="bg-[#11d452]/10 rounded-2xl p-4 mb-6">
                <div className="flex items-center justify-center gap-2 mb-1">
                  <Trophy size={24} className="text-amber-500" />
                  <span className="text-2xl font-bold text-[#11d452]">{endInfo.winnerName}</span>
                </div>
                <p className="text-sm text-slate-600">最终得分：<span className="font-bold text-[#11d452]">+{endInfo.winnerScore}</span></p>
              </div>
              <button onClick={() => { setShowEndModal(false); onOpenRoom(endInfo.roomId); }}
                className="w-full py-3 bg-[#11d452] text-white rounded-xl font-bold text-base active:scale-95 transition-all">
                查看对局记录
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
