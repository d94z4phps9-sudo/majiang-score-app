import { useState, useEffect } from 'react';
import { useStore } from '../store';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { ArrowLeft, Share, ChevronRight, Calendar } from 'lucide-react';

export default function RoomDetailView({ roomId, onNavigate }: { roomId: string, onNavigate: (v: any) => void }) {
  const { state } = useStore();
  const { user } = useAuth();
  const [fullRoom, setFullRoom] = useState<any>(null);
  const room = fullRoom || state.roomState || state.rooms.find(r => r.id === roomId);

  // 如果列表数据没有 rounds，加载完整数据
  useEffect(() => {
    if (!room || (room.rounds && room.rounds.length > 0)) return;
    (async () => {
      const { data: rounds } = await supabase.from('rounds').select('*').eq('room_id', roomId).order('round_number');
      if (rounds) {
        const withActions = await Promise.all(rounds.map(async (r: any) => {
          const { data: actions } = await supabase.from('actions').select('*').eq('round_id', r.id).order('sequence_num');
          return { ...r, actions: actions || [] };
        }));
        setFullRoom({ ...room, rounds: withActions });
      }
    })();
  }, [roomId]);

  if (!room) return (
    <div className="flex items-center justify-center min-h-screen bg-[#f6f8f6]">
      <p className="text-slate-400">房间未找到</p>
    </div>
  );

  // 标准化 action 字段（兼容原始 Supabase 字段名和前端驼峰名）
  const raw = (a: any, key: string) => a[key] ?? a[key.replace(/_./g, m => m[1].toUpperCase())];

  const scores: Record<string, number> = {};
  room.players.forEach((p: any) => scores[p.id] = 0);

  const historyItems: any[] = [];

  (room.rounds || []).forEach((r: any) => {
    (r.actions || []).forEach((a: any) => {
      // 兼容 score_changes_json / scoreChanges
      const scJson = a.score_changes_json || a.scoreChanges;
      const changes = typeof scJson === 'string' ? JSON.parse(scJson) : (scJson || {});
      Object.entries(changes).forEach(([pid, change]) => {
        scores[pid] = (scores[pid] || 0) + (change as number);
      });

      const scoreChange = changes[user!.id] || 0;
      const actorId = a.actor_id || a.actorId;
      const targetId = a.target_id || a.targetId;
      const actor = room.players.find((p: any) => p.id === actorId);
      const target = room.players.find((p: any) => p.id === targetId);

      // 兼容 details_json / details
      const detJson = a.details_json || a.details;
      const details = typeof detJson === 'string' ? JSON.parse(detJson) : (detJson || {});

      let title = '';
      let typeLabel = '';
      let typeColor = '';
      const actorName = actor?.username || '未知';

      if (a.type === 'ZI_MO') {
        title = `${actorName} 自摸 (${details?.handType || ''})`;
        typeLabel = '自摸';
        typeColor = 'bg-slate-200 text-slate-600';
      } else if (a.type === 'BU_GANG') {
        title = `${actorName} 补杠`;
        typeLabel = '杠牌';
        typeColor = 'bg-blue-100 text-blue-600';
      } else if (a.type === 'AN_GANG') {
        title = `${actorName} 暗杠`;
        typeLabel = '杠牌';
        typeColor = 'bg-indigo-100 text-indigo-600';
      } else if (a.type === 'ZHI_GANG') {
        title = `${actorName} 明杠 (放杠: ${target?.username || '未知'})`;
        typeLabel = '杠牌';
        typeColor = 'bg-cyan-100 text-cyan-600';
      } else if (a.type === 'LIU_JU') {
        title = '流局';
        typeLabel = '流局';
        typeColor = 'bg-slate-200 text-slate-600';
      }

      historyItems.push({
        id: a.id,
        roundNumber: r.round_number || r.roundNumber || 1,
        title,
        typeLabel,
        typeColor,
        scoreChange,
        time: new Date(a.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    });
  });

  const getPositionLabel = (pos: string): string => {
    const map: Record<string, string> = { 'EAST': '东', 'SOUTH': '南', 'WEST': '西', 'NORTH': '北' };
    return map[pos] || pos;
  };

  return (
    <div className="flex flex-col h-full min-h-screen bg-[#f6f8f6]">
      <header className="sticky top-0 z-50 flex items-center justify-between px-4 py-4 bg-[#f6f8f6]/90 backdrop-blur-md">
        <button onClick={() => room.is_finished ? onNavigate('HOME') : onNavigate('GAME')} className="flex items-center justify-center w-10 h-10 rounded-full hover:bg-slate-200 transition-colors">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-lg font-bold">对局详情</h1>
        <button className="flex items-center justify-center w-10 h-10 rounded-full hover:bg-slate-200 transition-colors">
          <Share size={20} />
        </button>
      </header>

      <div className="px-6 pb-2">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Calendar size={16} />
          <span>{new Date(room.createdAt || room.created_at || 0).toLocaleString([], { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
          <span className="mx-1">•</span>
          <span>广东红中麻将</span>
        </div>
      </div>

      <div className="px-4 py-4">
        <div className="grid grid-cols-2 gap-3">
          {room.players.map((p: any) => {
            const isMe = p.id === user!.id;
            return (
              <div key={p.id} className={`bg-white rounded-2xl p-4 shadow-sm relative overflow-hidden ${isMe ? 'border border-[#11d452]/20' : 'border border-slate-100'}`}>
                <div className={`absolute top-0 right-0 p-1 rounded-bl-lg ${isMe ? 'bg-[#11d452]/10' : 'bg-slate-100'}`}>
                  <span className={`text-xs font-bold px-1 ${isMe ? 'text-[#11d452]' : 'text-slate-500'}`}>{getPositionLabel(p.position)}</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <div className="relative">
                    <div className="w-12 h-12 rounded-full bg-slate-100 mb-1 flex items-center justify-center text-xl">
                      {p.avatar || p.username?.charAt(0) || '?'}
                    </div>
                    {isMe && (
                      <div className="absolute -bottom-1 -right-1 bg-[#11d452] text-white text-[10px] px-1.5 py-0.5 rounded-full border-2 border-white">
                        我
                      </div>
                    )}
                  </div>
                  <span className="font-medium truncate w-full text-center text-sm">{p.username}</span>
                  <span className={`text-2xl font-bold ${(scores[p.id] || 0) > 0 ? 'text-[#11d452]' : (scores[p.id] || 0) < 0 ? 'text-red-500' : 'text-slate-800'}`}>
                    {(scores[p.id] || 0) > 0 ? '+' : ''}{scores[p.id] || 0}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="w-full h-2 bg-slate-100"></div>

      <div className="sticky top-[72px] z-40 bg-[#f6f8f6] px-6 py-4 border-b border-slate-100 flex justify-between items-center">
        <h3 className="text-lg font-bold">对局记录 <span className="text-sm font-normal text-slate-500 ml-1">(共{(room.rounds?.length || 1) - 1}局)</span></h3>
      </div>

      <div className="flex flex-col pb-8">
        {historyItems.reverse().map((item: any) => (
          <div key={item.id} className="group active:bg-slate-50 transition-colors border-b border-slate-100 cursor-pointer">
            <div className="flex items-center gap-4 px-6 py-4">
              <div className={`flex flex-col items-center justify-center shrink-0 w-12 h-12 rounded-full ${item.scoreChange > 0 ? 'bg-[#11d452]/10 text-[#11d452]' : 'bg-slate-100 text-slate-500'}`}>
                <span className="text-sm font-bold">{String(item.roundNumber).padStart(2, '0')}</span>
              </div>
              <div className="flex flex-1 flex-col justify-center min-w-0">
                <div className="flex justify-between items-baseline mb-1">
                  <p className="text-base font-bold truncate">{item.title}</p>
                  <span className={`font-bold text-lg ${item.scoreChange > 0 ? 'text-[#11d452]' : item.scoreChange < 0 ? 'text-red-500' : 'text-slate-400'}`}>
                    {item.scoreChange > 0 ? '+' : ''}{item.scoreChange}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className={`px-1.5 py-0.5 rounded text-[10px] ${item.typeColor}`}>{item.typeLabel}</span>
                  <span>{item.time}</span>
                </div>
              </div>
              <ChevronRight size={16} className="text-slate-300" />
            </div>
          </div>
        ))}
        {historyItems.length === 0 && (
          <div className="text-center text-slate-400 text-sm py-8">暂无对局记录</div>
        )}
        <div className="py-8 text-center">
          <p className="text-xs text-slate-400">- 已经到底了 -</p>
        </div>
      </div>
    </div>
  );
}
