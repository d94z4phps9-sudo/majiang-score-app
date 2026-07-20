import { useState, useEffect, useRef } from 'react';
import { useStore } from '../store';
import { useAuth } from '../lib/auth';
import { ArrowLeft, History, Undo2, CheckCircle2, X, Crown, RefreshCw, Trophy } from 'lucide-react';
import { HAND_TYPES, POSITION_LABELS, getMaHintByOffset, calculateOffset } from '../constants';
import { ActionType, RemotePlayer } from '../types';
import { motion, AnimatePresence } from 'motion/react';

export default function GameView({ onNavigate, onOpenRoom }: { onNavigate: (v: any) => void, onOpenRoom: (id: string) => void }) {
  const { state, addAction, undoLastAction, endRoom, refreshRoom, clearFinishedNotification } = useStore();
  const { user } = useAuth();
  const room = state.roomState || state.rooms.find(r => r.id === state.currentRoomId);

  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    type: ActionType | null;
    step: number;
    actorId?: string;
    targetId?: string;
    handType?: string;
    maCount?: number;
  }>({ isOpen: false, type: null, step: 0 });

  const [floatingScores, setFloatingScores] = useState<{id: string, playerId: string, score: number}[]>([]);
  const [showEndRoomConfirm, setShowEndRoomConfirm] = useState(false);
  const [showWinnerModal, setShowWinnerModal] = useState(false);
  const [winnerInfo, setWinnerInfo] = useState<{ name: string; score: number } | null>(null);
  const [actionError, setActionError] = useState('');
  const prevFinishedRef = useRef(false);

  // 被动检测：轮询发现房间被他人结束 → 弹雀神窗
  useEffect(() => {
    if (!room) return;
    const isFinished = room.is_finished ?? false;
    if (isFinished && !prevFinishedRef.current) {
      prevFinishedRef.current = true;
      // 算雀神
      const calcScores: Record<string, number> = {};
      room.players.forEach((p: any) => calcScores[p.id] = 0);
      room.rounds?.forEach((r: any) => {
        r.actions?.forEach((a: any) => {
          const scJson = a.score_changes_json || a.scoreChanges;
          const changes = typeof scJson === 'string' ? JSON.parse(scJson) : (scJson || {});
          Object.entries(changes || {}).forEach(([pid, c]: any) => { calcScores[pid] = (calcScores[pid] || 0) + c; });
        });
      });
      let maxS = -Infinity, wid = '';
      Object.entries(calcScores).forEach(([pid, s]) => { if (s > maxS) { maxS = s; wid = pid; } });
      const w = room.players.find((p: any) => p.id === wid);
      setWinnerInfo({ name: w?.username || '未知', score: maxS });
      setShowWinnerModal(true);
    }
  }, [room?.is_finished]);

  if (!room) {
    const fallbackRoom = state.rooms.find(r => r.id === state.currentRoomId && !r.isFinished);
    if (fallbackRoom) {
      // 有房间数据但还没进 Realtime 频道，先渲染基础数据
      return (
        <div className="flex items-center justify-center min-h-screen bg-[#f6f8f6]">
          <div className="text-center">
            <p className="text-slate-400 text-sm mb-3">正在同步对局数据...</p>
            <button onClick={async () => { await refreshRoom(); }} className="px-4 py-2 bg-[#11d452] text-white rounded-xl font-bold text-sm">点击加载</button>
          </div>
        </div>
      );
    }
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f6f8f6]">
        <div className="text-center text-slate-400">
          <div className="text-4xl mb-4">🀄️</div>
          <p className="font-bold text-slate-700">正在加载对局...</p>
          <p className="text-xs mt-2">如果长时间停留，请返回首页重新进入</p>
          <button onClick={() => onNavigate('HOME')} className="mt-4 px-4 py-2 bg-slate-200 text-slate-600 rounded-xl text-sm font-bold">返回首页</button>
        </div>
      </div>
    );
  }

  const currentRound = room.rounds?.[room.rounds.length - 1];

  // Calculate scores
  const scores: Record<string, number> = {};
  room.players.forEach(p => scores[p.id] = 0);
  room.rounds?.forEach(r => {
    r.actions?.forEach(a => {
      const changes = typeof a.scoreChanges === 'string' ? JSON.parse(a.scoreChanges as string) : a.scoreChanges;
      if (changes) {
        Object.entries(changes).forEach(([pid, change]) => {
          scores[pid] = (scores[pid] || 0) + (change as number);
        });
      }
    });
  });

  const getPlayerDisplayName = (p: RemotePlayer): string => {
    if (p.id === user!.id) return p.username + ' (我)';
    return p.username;
  };

  const getPositionLabel = (pos: string): string => {
    const map: Record<string, string> = { 'EAST': '东', 'SOUTH': '南', 'WEST': '西', 'NORTH': '北' };
    return map[pos] || pos;
  };

  const handleActionClick = (type: ActionType) => {
    setActionError('');
    if (type === 'LIU_JU') {
      setModalState({ isOpen: true, type, step: 1 });
      return;
    }
    setModalState({ isOpen: true, type, step: 1 });
  };

  const closeActionModal = () => setModalState({ isOpen: false, type: null, step: 0 });

  const executeAction = async (finalState: typeof modalState) => {
    const changes: Record<string, number> = {};
    room.players.forEach(p => changes[p.id] = 0);

    if (finalState.type === 'BU_GANG' || finalState.type === 'AN_GANG') {
      const actor = finalState.actorId!;
      room.players.forEach(p => {
        if (p.id === actor) {
          changes[p.id] = 3;
        } else {
          changes[p.id] = -1;
        }
      });
    } else if (finalState.type === 'ZHI_GANG') {
      changes[finalState.actorId!] = 3;
      changes[finalState.targetId!] = -3;
    } else if (finalState.type === 'ZI_MO') {
      const winnerId = finalState.actorId!;
      const handType = HAND_TYPES.find(h => h.name === finalState.handType)!;
      const maCount = finalState.maCount || 0;

      let loserDeduction = 0;
      if (room.config?.mode === 'FAN') {
        loserDeduction = (handType.fan + maCount) * (room.config.baseScore || 1);
      } else {
        loserDeduction = handType.multiplier + maCount;
      }

      let winnerTotal = 0;
      room.players.forEach(p => {
        if (p.id !== winnerId) {
          changes[p.id] = -loserDeduction;
          winnerTotal += loserDeduction;
        }
      });
      changes[winnerId] = winnerTotal;
    } else if (finalState.type === 'LIU_JU') {
      if (finalState.handType === 'DISCARD' && currentRound) {
        currentRound.actions?.forEach(a => {
          const aChanges = typeof a.scoreChanges === 'string' ? JSON.parse(a.scoreChanges as string) : a.scoreChanges;
          if (aChanges) {
            Object.entries(aChanges).forEach(([pid, change]) => {
              changes[pid] -= change as number;
            });
          }
        });
      }
    }

    // Animate scores
    const newFloats = Object.entries(changes).filter(([_, v]) => v !== 0).map(([pid, v]) => ({
      id: Math.random().toString(),
      playerId: pid,
      score: v,
    }));
    setFloatingScores(prev => [...prev, ...newFloats]);
    setTimeout(() => {
      setFloatingScores(prev => prev.filter(f => !newFloats.find(nf => nf.id === f.id)));
    }, 2000);

    const result = await addAction(room.id, {
      type: finalState.type!,
      actorId: finalState.actorId,
      targetId: finalState.targetId,
      scoreChanges: changes,
      details: { handType: finalState.handType, maCount: finalState.maCount },
    });

    if (!result.success) {
      setActionError(result.error || '操作失败');
      if ('refresh' in result) await refreshRoom();
    } else {
      setActionError('');
    }

    closeActionModal();
  };

  const handleUndo = async () => {
    const success = await undoLastAction(room.id);
    if (!success) {
      setActionError('撤销失败，可能数据已被他人更新');
    }
  };

  const handleEndRoom = () => {
    setShowEndRoomConfirm(true);
  };

  const confirmEndRoom = async () => {
    try {
      // 先算雀神再结束
      const calcScores: Record<string, number> = {};
      room.players.forEach((p: any) => calcScores[p.id] = 0);
      room.rounds?.forEach((r: any) => {
        r.actions?.forEach((a: any) => {
          const scJson = a.score_changes_json || a.scoreChanges;
          const changes = typeof scJson === 'string' ? JSON.parse(scJson) : (scJson || {});
          Object.entries(changes || {}).forEach(([pid, c]: any) => { calcScores[pid] = (calcScores[pid] || 0) + c; });
        });
      });
      let maxS = -Infinity, wid = '';
      Object.entries(calcScores).forEach(([pid, s]) => { if (s > maxS) { maxS = s; wid = pid; } });
      const w = room.players.find((p: any) => p.id === wid);

      await endRoom(room.id);
      setShowEndRoomConfirm(false);
      setWinnerInfo({ name: w?.username || '未知', score: maxS });
      setShowWinnerModal(true);
    } catch (e: any) {
      alert(e.message);
    }
  };

  if (!currentRound) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f6f8f6]">
        <p>加载中...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-screen bg-[#f6f8f6]">
      <header className="sticky top-0 z-10 bg-[#f6f8f6]/95 backdrop-blur-md border-b border-[#11d452]/10 px-4 pt-4 pb-3 flex items-center">
        <div className="w-10 shrink-0">
          <button onClick={() => onNavigate('HOME')} className="p-2 -ml-2 rounded-full hover:bg-[#11d452]/10 text-slate-800 transition-colors">
            <ArrowLeft size={22} />
          </button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center">
          <h2 className="text-lg font-bold leading-tight tracking-tight">第 {currentRound.roundNumber || 1} 局</h2>
          <span className="text-xs font-medium text-[#11d452] tracking-wide">红中麻将 (136张)</span>
        </div>
        <div className="w-10 shrink-0 flex items-center justify-end gap-0.5">
          <button onClick={async () => { await refreshRoom(); setActionError(''); }} className="p-2 rounded-full hover:bg-[#11d452]/10 text-slate-800 transition-colors" title="刷新">
            <RefreshCw size={20} />
          </button>
          <button onClick={() => onOpenRoom(room.id)} className="p-2 -mr-2 rounded-full hover:bg-[#11d452]/10 text-slate-800 transition-colors">
            <History size={20} />
          </button>
        </div>
      </header>

      {actionError && (
        <div className="mx-4 mt-2 p-2 bg-amber-50 text-amber-700 text-xs rounded-lg border border-amber-200 text-center flex items-center justify-center gap-2">
          <span>{actionError}</span>
          <button onClick={async () => { await refreshRoom(); setActionError(''); }} className="underline font-bold shrink-0">刷新</button>
        </div>
      )}

      <main className="flex-1 flex flex-col gap-6 p-4 pb-32">
        <section className="grid grid-cols-2 gap-4">
          {room.players.map((p, i) => {
            const isDealer = i === (room.currentDealerIndex ?? 0);
            const isMe = p.id === user!.id;
            return (
              <div key={p.id} className={`relative overflow-hidden rounded-xl bg-white shadow-sm border-2 p-5 flex flex-col gap-1 transition-transform active:scale-98 ${
                isMe ? 'border-[#11d452]' : 'border-transparent'
              }`}>
                <div className="absolute top-0 right-0 p-2 opacity-5 text-slate-800">
                  <span className="text-6xl font-bold">{getPositionLabel(p.position)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={`text-sm font-bold uppercase tracking-wider ${isMe ? 'text-[#11d452]' : 'text-slate-500'}`}>
                    {getPositionLabel(p.position)}风 {isMe ? '(我)' : ''}
                  </span>
                  <div className="flex items-center gap-1">
                    {isDealer && <Crown size={16} className="text-amber-500" />}
                    {isMe && <span className="flex h-2 w-2 rounded-full bg-[#11d452]"></span>}
                  </div>
                </div>
                <p className="text-xs text-slate-400 truncate">{getPlayerDisplayName(p)}</p>
                <div className="mt-1 relative">
                  <span className={`text-4xl font-bold tracking-tight ${
                    (scores[p.id] || 0) > 0 ? 'text-[#11d452]' : (scores[p.id] || 0) < 0 ? 'text-slate-800' : 'text-slate-800'
                  }`}>
                    {(scores[p.id] || 0) > 0 ? '+' : ''}{scores[p.id] || 0}
                  </span>
                  <AnimatePresence>
                    {floatingScores.filter(f => f.playerId === p.id).map(f => (
                      <motion.div
                        key={f.id}
                        initial={{ opacity: 0, y: 10, scale: 0.8 }}
                        animate={{ opacity: 1, y: -30, scale: 1.2 }}
                        exit={{ opacity: 0, y: -50 }}
                        transition={{ duration: 1 }}
                        className={`absolute left-0 top-0 text-2xl font-bold ${f.score > 0 ? 'text-[#11d452]' : 'text-red-500'}`}
                      >
                        {f.score > 0 ? '+' : ''}{f.score}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
        </section>

        <section className="flex flex-col gap-4">
          <h3 className="text-lg font-bold text-slate-800 px-1 flex items-center gap-2">
            <span className="text-[#11d452] text-xl">⚡</span> 当前操作
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => handleActionClick('BU_GANG')} className="group relative flex flex-col justify-end p-5 h-32 rounded-xl overflow-hidden shadow-sm active:scale-95 transition-all bg-gradient-to-br from-blue-500 to-blue-600">
              <span className="relative z-10 text-white text-xl font-bold leading-none mb-1">补杠</span>
              <span className="relative z-10 text-white/80 text-xs font-medium">+1 分 (每家)</span>
            </button>
            <button onClick={() => handleActionClick('AN_GANG')} className="group relative flex flex-col justify-end p-5 h-32 rounded-xl overflow-hidden shadow-sm active:scale-95 transition-all bg-gradient-to-br from-indigo-500 to-indigo-600">
              <span className="relative z-10 text-white text-xl font-bold leading-none mb-1">暗杠</span>
              <span className="relative z-10 text-white/80 text-xs font-medium">+2 分 (每家)</span>
            </button>
            <button onClick={() => handleActionClick('ZHI_GANG')} className="group relative flex flex-col justify-end p-5 h-32 rounded-xl overflow-hidden shadow-sm active:scale-95 transition-all bg-gradient-to-br from-cyan-500 to-cyan-600">
              <span className="relative z-10 text-white text-xl font-bold leading-none mb-1">明杠</span>
              <span className="relative z-10 text-white/80 text-xs font-medium">+1 分 (放杠者)</span>
            </button>
            <button onClick={() => handleActionClick('ZI_MO')} className="group relative flex flex-col justify-end p-5 h-32 rounded-xl overflow-hidden shadow-sm active:scale-95 transition-all bg-gradient-to-br from-[#11d452] to-green-600">
              <span className="relative z-10 text-white text-xl font-bold leading-none mb-1">自摸 (胡)</span>
              <span className="relative z-10 text-white/80 text-xs font-medium">马牌计算</span>
            </button>
          </div>
        </section>
      </main>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-[#f6f8f6] via-[#f6f8f6] to-transparent pt-8 z-20 max-w-md mx-auto">
        <div className="flex gap-3">
          <button onClick={() => handleActionClick('LIU_JU')} className="flex-1 flex items-center justify-center h-14 rounded-full bg-white border border-slate-200 text-slate-800 font-bold text-base shadow-sm active:scale-95 transition-all">
            流局
          </button>
          <button onClick={handleUndo} className="flex items-center justify-center aspect-square h-14 rounded-full bg-slate-200 text-slate-600 active:scale-90 transition-all hover:bg-slate-300">
            <Undo2 size={24} />
          </button>
          <button onClick={handleEndRoom} className="flex-1 flex items-center justify-center h-14 rounded-full bg-slate-900 text-white font-bold text-base shadow-lg active:scale-95 transition-all">
            结束本局
            <CheckCircle2 size={20} className="ml-2 text-[#11d452]" />
          </button>
        </div>
      </div>

      {/* Action Modal */}
      <AnimatePresence>
        {modalState.isOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center max-w-md mx-auto">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
              onClick={closeActionModal}
            />
            <motion.div
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-full bg-white rounded-t-3xl sm:rounded-3xl p-6 pb-safe shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              <button onClick={closeActionModal} className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 bg-slate-100 rounded-full">
                <X size={20} />
              </button>

              {modalState.step === 1 && modalState.type !== 'LIU_JU' && (
                <div>
                  <h3 className="text-xl font-bold mb-6">请选择操作人</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {room.players.map(p => (
                      <button
                        key={p.id}
                        onClick={() => {
                          if (modalState.type === 'ZHI_GANG') {
                            setModalState({ ...modalState, actorId: p.id, step: 2 });
                          } else if (modalState.type === 'ZI_MO') {
                            setModalState({ ...modalState, actorId: p.id, step: 2, handType: '鸡胡', maCount: 0 });
                          } else {
                            executeAction({ ...modalState, actorId: p.id });
                          }
                        }}
                        className="p-4 rounded-2xl border-2 border-slate-100 bg-slate-50 hover:border-[#11d452] hover:bg-[#11d452]/5 text-lg font-bold transition-colors"
                      >
                        {getPlayerDisplayName(p)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {modalState.step === 2 && modalState.type === 'ZHI_GANG' && (
                <div>
                  <h3 className="text-xl font-bold mb-6">请选择放杠人</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {room.players.filter(p => p.id !== modalState.actorId).map(p => (
                      <button
                        key={p.id}
                        onClick={() => executeAction({ ...modalState, targetId: p.id })}
                        className="p-4 rounded-2xl border-2 border-slate-100 bg-slate-50 hover:border-red-500 hover:bg-red-50 text-lg font-bold transition-colors"
                      >
                        {getPlayerDisplayName(p)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {modalState.step === 2 && modalState.type === 'ZI_MO' && (
                <div className="flex flex-col gap-6">
                  <div>
                    <h3 className="text-xl font-bold mb-2">自摸结算</h3>
                    <div className="bg-amber-50 text-amber-700 p-3 rounded-xl text-sm border border-amber-200">
                      <strong>目标中马牌：</strong>
                      {(() => {
                        const actorIndex = room.players.findIndex(p => p.id === modalState.actorId);
                        const offset = calculateOffset(actorIndex, room.currentDealerIndex ?? 0);
                        return getMaHintByOffset(offset);
                      })()}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">胡牌牌型</label>
                    <select
                      value={modalState.handType}
                      onChange={(e) => setModalState({ ...modalState, handType: e.target.value })}
                      className="w-full p-3 rounded-xl border-slate-200 bg-slate-50 focus:border-[#11d452] focus:ring-[#11d452] font-medium"
                    >
                      {HAND_TYPES.map(h => (
                        <option key={h.name} value={h.name}>
                          {h.name} ({room.config?.mode === 'FAN' ? `${h.fan}番` : `${h.multiplier}倍`})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">中马数量</label>
                    <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                      {[0,1,2,3,4,5,6].map(num => (
                        <button
                          key={num}
                          onClick={() => setModalState({ ...modalState, maCount: num })}
                          className={`flex-shrink-0 w-12 h-12 rounded-xl font-bold text-lg transition-colors ${
                            modalState.maCount === num ? 'bg-[#11d452] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => executeAction(modalState)}
                    className="w-full bg-[#11d452] text-white rounded-xl p-4 font-bold text-lg mt-2 active:scale-95 transition-transform"
                  >
                    确认结算
                  </button>
                </div>
              )}

              {modalState.step === 1 && modalState.type === 'LIU_JU' && (
                <div>
                  <h3 className="text-xl font-bold mb-2">流局确认</h3>
                  <p className="text-slate-500 mb-6">本局无人胡牌，是否保留已记录的杠分？</p>
                  <div className="flex flex-col gap-3">
                    <button
                      onClick={() => executeAction({ ...modalState, handType: 'KEEP' })}
                      className="w-full bg-[#11d452] text-white rounded-xl p-4 font-bold text-lg active:scale-95 transition-transform"
                    >
                      保留杠分，进入下一局
                    </button>
                    <button
                      onClick={() => executeAction({ ...modalState, handType: 'DISCARD' })}
                      className="w-full bg-red-50 text-red-600 border border-red-200 rounded-xl p-4 font-bold text-lg active:scale-95 transition-transform"
                    >
                      作废杠分，进入下一局
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* End Room Modal */}
      <AnimatePresence>
        {showEndRoomConfirm && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center max-w-md mx-auto">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
              onClick={() => setShowEndRoomConfirm(false)}
            />
            <motion.div
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-full bg-white rounded-t-3xl sm:rounded-3xl p-6 pb-safe shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              <button onClick={() => setShowEndRoomConfirm(false)} className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 bg-slate-100 rounded-full">
                <X size={20} />
              </button>
              <div>
                <h3 className="text-xl font-bold mb-2 text-red-600">结束房间确认</h3>
                <p className="text-slate-500 mb-6">确定要结束当前房间吗？结束之后将无法继续记账，并生成最终总账单。</p>
                <div className="flex flex-col gap-3">
                  <button
                    onClick={confirmEndRoom}
                    className="w-full bg-red-500 text-white rounded-xl p-4 font-bold text-lg active:scale-95 transition-transform"
                  >
                    确认结束
                  </button>
                  <button
                    onClick={() => setShowEndRoomConfirm(false)}
                    className="w-full bg-slate-100 text-slate-600 rounded-xl p-4 font-bold text-lg active:scale-95 transition-transform"
                  >
                    取消
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Winner Modal */}
      <AnimatePresence>
        {showWinnerModal && winnerInfo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 max-w-md mx-auto">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50" onClick={() => setShowWinnerModal(false)} />
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }}
              className="relative bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl text-center">
              <button onClick={() => setShowWinnerModal(false)} className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
              <div className="text-6xl mb-4">🏆</div>
              <h2 className="text-xl font-bold text-slate-800 mb-1">对局已结束</h2>
              <p className="text-slate-500 text-sm mb-4">恭喜雀神诞生！</p>
              <div className="bg-[#11d452]/10 rounded-2xl p-4 mb-6">
                <div className="flex items-center justify-center gap-2 mb-1">
                  <Trophy size={24} className="text-amber-500" />
                  <span className="text-2xl font-bold text-[#11d452]">{winnerInfo.name}</span>
                </div>
                <p className="text-sm text-slate-600">最终得分：<span className="font-bold text-[#11d452]">+{winnerInfo.score}</span></p>
              </div>
              <div className="flex gap-3">
                <button onClick={() => { setShowWinnerModal(false); clearFinishedNotification(); onNavigate('HOME'); }}
                  className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold text-sm">
                  返回首页
                </button>
                <button onClick={() => { setShowWinnerModal(false); clearFinishedNotification(); onOpenRoom(room.id); }}
                  className="flex-1 py-3 bg-[#11d452] text-white rounded-xl font-bold text-sm">
                  查看对局记录
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
