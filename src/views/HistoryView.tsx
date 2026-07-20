import { useState } from 'react';
import { useStore } from '../store';
import { useAuth } from '../lib/auth';
import { ArrowLeft, Grid, ChevronRight, Trash2, X } from 'lucide-react';

export default function HistoryView({ onNavigate, onOpenRoom }: { onNavigate: (v: any) => void, onOpenRoom: (id: string) => void }) {
  const { state, deleteRoom } = useStore();
  const { user } = useAuth();
  const [filter, setFilter] = useState<'all' | 'week' | 'month'>('all');
  const [deleteModal, setDeleteModal] = useState<{ show: boolean; roomId: string | null }>({ show: false, roomId: null });

  // 筛选
  const now = Date.now();
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const monthAgo = now - 30 * 24 * 60 * 60 * 1000;

  const allFinished = state.rooms.filter(r => r.isFinished);
  const finishedRooms = filter === 'week'
    ? allFinished.filter(r => (r.createdAt || r.created_at || 0) >= weekAgo)
    : filter === 'month'
    ? allFinished.filter(r => (r.createdAt || r.created_at || 0) >= monthAgo)
    : allFinished;

  let totalScore = 0;
  let wins = 0;
  let totalRounds = 0;

  finishedRooms.forEach(room => {
    let roomScore = 0;
    room.rounds?.forEach(round => {
      if (!round.isFinished) return;
      totalRounds++;
      let roundScore = 0;
      round.actions?.forEach(a => {
        const changes = typeof a.scoreChanges === 'string' ? JSON.parse(a.scoreChanges) : (a.scoreChanges || {});
        if (changes[user!.id]) roundScore += changes[user!.id];
      });
      roomScore += roundScore;
      if (roundScore > 0) wins++;
    });
    totalScore += roomScore;
  });

  const winRate = totalRounds > 0 ? Math.round((wins / totalRounds) * 100) : 0;

  return (
    <div className="flex flex-col h-full min-h-screen bg-[#f6f8f6]">
      <header className="sticky top-0 z-10 bg-[#f6f8f6]/90 backdrop-blur-md border-b border-[#11d452]/10 px-4 py-3">
        <div className="flex items-center">
          <button onClick={() => onNavigate('HOME')} className="flex items-center justify-center w-10 h-10 rounded-full hover:bg-[#11d452]/10 transition-colors text-slate-900 shrink-0">
            <ArrowLeft size={24} />
          </button>
          <h1 className="text-lg font-bold text-center flex-1">历史战绩</h1>
          <div className="w-10 shrink-0"></div>
        </div>
        <div className="mt-4 flex gap-3 overflow-x-auto pb-2 no-scrollbar">
          {(['all', 'week', 'month'] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`flex h-9 shrink-0 items-center justify-center gap-x-2 rounded-full px-6 transition-all active:scale-95 ${
                filter === f
                  ? 'bg-[#11d452] text-white shadow-sm shadow-[#11d452]/30'
                  : 'bg-white border border-[#11d452]/20 text-slate-600 hover:bg-[#11d452]/5'
              }`}>
              <p className="text-sm font-medium">{f === 'all' ? '全部' : f === 'week' ? '本周' : '本月'}</p>
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 px-4 py-4 space-y-4 overflow-y-auto pb-8">
        <div className="bg-gradient-to-br from-[#11d452]/20 to-[#11d452]/5 rounded-xl p-5 mb-6 border border-[#11d452]/10">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-slate-600 font-medium">总局数</span>
            <span className="text-xs bg-white/50 px-2 py-1 rounded text-[#0ea640] font-bold">广东红中麻将</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-bold text-slate-900">{totalRounds}</span>
            <span className="text-sm text-slate-500">场</span>
          </div>
          <div className="mt-4 flex gap-8">
            <div>
              <p className="text-xs text-slate-500 mb-1">胜率</p>
              <p className="text-lg font-bold text-[#11d452]">{winRate}%</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">总积分</p>
              <p className="text-lg font-bold text-slate-900">{totalScore > 0 ? '+' : ''}{totalScore}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 px-1">
          <span className="h-px flex-1 bg-[#11d452]/20"></span>
          <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">全部记录</span>
          <span className="h-px flex-1 bg-[#11d452]/20"></span>
        </div>

        {finishedRooms.map(room => {
          const playerScores: Record<string, number> = {};
          room.players.forEach((p: any) => playerScores[p.id] = 0);

          room.rounds?.forEach(round => {
            round.actions?.forEach(a => {
              const changes = typeof a.scoreChanges === 'string' ? JSON.parse(a.scoreChanges) : (a.scoreChanges || {});
              Object.entries(changes).forEach(([pid, change]) => {
                playerScores[pid] = (playerScores[pid] || 0) + (change as number);
              });
            });
          });

          const myScore = playerScores[user!.id] || 0;

          return (
            <div
              key={room.id}
              className="group relative flex flex-col gap-3 bg-white p-4 rounded-xl shadow-sm border border-transparent hover:border-[#11d452]/30 transition-all active:scale-[0.99] cursor-pointer"
            >
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setDeleteModal({ show: true, roomId: room.id });
                }}
                className="absolute top-3 right-3 p-2 rounded-full bg-red-50 text-red-400 md:opacity-0 md:group-hover:opacity-100 hover:bg-red-100 hover:text-red-500 transition-all z-10"
              >
                <Trash2 size={16} />
              </button>
              <div onClick={() => onOpenRoom(room.id)}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2.5 rounded-lg ${myScore > 0 ? 'bg-[#11d452]/10 text-[#11d452]' : 'bg-slate-100 text-slate-500'}`}>
                      <Grid size={24} />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">红中麻将</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {new Date(room.createdAt || room.created_at || 0).toLocaleString([], { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })} · {(room.rounds?.length || 1) - 1}局
                      </p>
                    </div>
                  </div>
                  <div className={`flex items-center font-bold text-lg ${myScore > 0 ? 'text-[#11d452]' : myScore < 0 ? 'text-red-500' : 'text-slate-500'}`}>
                    {myScore > 0 ? '+' : ''}{myScore}
                    <ChevronRight size={20} className="text-slate-300 ml-2" />
                  </div>
                </div>
                <div className="h-px w-full bg-slate-100"></div>
                <div className="grid grid-cols-4 gap-2 text-center text-sm">
                  {room.players.map((p: any) => (
                    <div key={p.id} className="flex flex-col gap-1">
                      <span className="text-xs text-slate-400 truncate">{p.username}</span>
                      <span className={`font-bold ${(playerScores[p.id] || 0) > 0 ? 'text-[#11d452]' : (playerScores[p.id] || 0) < 0 ? 'text-red-500' : 'text-slate-600'}`}>
                        {(playerScores[p.id] || 0) > 0 ? '+' : ''}{playerScores[p.id] || 0}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
        {finishedRooms.length === 0 && (
          <div className="text-center text-slate-400 text-sm py-8">暂无对局记录</div>
        )}
      </main>

      {deleteModal.show && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-2xl p-6 mx-4 max-w-sm w-full shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">确认删除</h3>
              <button
                onClick={() => setDeleteModal({ show: false, roomId: null })}
                className="p-1 rounded-full hover:bg-slate-100 transition-colors"
              >
                <X size={20} className="text-slate-400" />
              </button>
            </div>
            <p className="text-slate-600 mb-6">确定要删除这条对局记录吗？此操作无法撤销。</p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteModal({ show: false, roomId: null })}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 text-slate-600 font-medium hover:bg-slate-50 transition-colors"
              >
                取消
              </button>
              <button
                onClick={() => {
                  if (deleteModal.roomId) {
                    deleteRoom(deleteModal.roomId);
                    setDeleteModal({ show: false, roomId: null });
                  }
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-500 text-white font-medium hover:bg-red-600 transition-colors"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
