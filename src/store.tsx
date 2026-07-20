import { createContext, useContext, useState, useEffect, useCallback, ReactNode, useRef } from 'react';
import { supabase } from './lib/supabase';
import { useAuth } from './lib/auth';
import type { RealtimeChannel } from '@supabase/supabase-js';

interface RemotePlayer {
  id: string;
  username: string;
  avatar: string;
  position: string;
}

interface Room {
  id: string;
  config: { mode: string; baseScore: number };
  config_json?: string;
  isFinished: boolean;
  is_finished?: boolean;
  current_dealer_index: number;
  currentDealerIndex?: number;
  created_by: string;
  created_at: number;
  createdAt?: number;
  players: RemotePlayer[];
  rounds: any[];
}

interface ActionResult { success: boolean; error?: string; }
interface StoreContextType {
  state: { rooms: Room[]; currentRoomId: string | null; roomState: Room | null };
  rooms: Room[];
  currentRoomId: string | null;
  roomState: Room | null;
  createRoom: (players: RemotePlayer[], config: { mode: string; baseScore: number }, dealerIndex: number) => Promise<string>;
  enterRoom: (roomId: string) => void;
  leaveRoom: () => void;
  refreshRoom: () => Promise<void>;
  addAction: (roomId: string, action: any) => Promise<ActionResult>;
  undoLastAction: (roomId: string) => Promise<boolean>;
  endRoom: (roomId: string) => Promise<void>;
  deleteRoom: (roomId: string) => Promise<void>;
  loadRooms: () => Promise<void>;
  finishedNotification: { roomId: string; winnerName: string; winnerScore: number } | null;
  clearFinishedNotification: () => void;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(null);
  const [roomState, setRoomState] = useState<Room | null>(null);
  const [finishedNotification, setFinishedNotification] = useState<{ roomId: string; winnerName: string; winnerScore: number } | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const normalizedRoom = (raw: any): Room => ({
    id: raw.id,
    config: raw.config_json ? JSON.parse(raw.config_json) : (raw.config || { mode: 'FAN', baseScore: 1 }),
    isFinished: raw.is_finished ?? raw.isFinished ?? false,
    current_dealer_index: raw.current_dealer_index ?? raw.currentDealerIndex ?? 0,
    created_by: raw.created_by,
    created_at: raw.created_at ?? raw.createdAt ?? 0,
    players: (raw.players || []).map((p: any) => ({
      id: p.id || p.user_id,
      username: p.username || p.name || '',
      avatar: p.avatar || '',
      position: p.position,
    })),
    rounds: (raw.rounds || []).map((r: any) => ({
      id: r.id,
      roundNumber: r.round_number,
      isFinished: r.is_finished ?? false,
      version: r.version ?? 0,
      actions: (r.actions || []).map((a: any) => ({
        id: a.id,
        type: a.type,
        actorId: a.actor_id,
        targetId: a.target_id,
        scoreChanges: a.score_changes_json ? JSON.parse(a.score_changes_json) : {},
        timestamp: a.timestamp,
        details: a.details_json ? JSON.parse(a.details_json) : undefined,
      })),
    })),
  });

  const loadFullRoom = async (roomId: string): Promise<Room | null> => {
    const { data: room } = await supabase.from('rooms').select('*').eq('id', roomId).single();
    if (!room) return null;

    const { data: players } = await supabase
      .from('room_players')
      .select('user_id, position, profiles!inner(username, avatar)')
      .eq('room_id', roomId);

    const { data: rounds } = await supabase
      .from('rounds')
      .select('*')
      .eq('room_id', roomId)
      .order('round_number', { ascending: true });

    let roundsWithActions = [];
    if (rounds) {
      roundsWithActions = await Promise.all(rounds.map(async (r) => {
        const { data: actions } = await supabase
          .from('actions')
          .select('*')
          .eq('round_id', r.id)
          .order('sequence_num', { ascending: true });
        return { ...r, actions: actions || [] };
      }));
    }

    const mappedPlayers = (players || []).map((p: any) => ({
      id: p.user_id,
      username: p.profiles?.username || '',
      avatar: p.profiles?.avatar || '',
      position: p.position,
    }));

    return normalizedRoom({
      ...room,
      players: mappedPlayers,
      rounds: roundsWithActions,
    });
  };

  const loadRooms = useCallback(async () => {
    if (!user) return;
    try {
      const { data: myRooms, error: rpErr } = await supabase
        .from('room_players')
        .select('room_id')
        .eq('user_id', user.id);

      if (rpErr) { console.error('loadRooms rp:', rpErr.message); setRooms([]); return; }
      if (!myRooms || myRooms.length === 0) { setRooms([]); return; }

      const roomIds = myRooms.map(r => r.room_id);
      const { data: roomData, error: rmErr } = await supabase
        .from('rooms')
        .select('*')
        .in('id', roomIds)
        .order('created_at', { ascending: false });

      if (rmErr) { console.error('loadRooms rm:', rmErr.message); setRooms([]); return; }
      if (!roomData) { setRooms([]); return; }

      const roomsWithPlayers = await Promise.all(roomData.map(async (room) => {
        const { data: players } = await supabase
          .from('room_players')
          .select('user_id, position, profiles!inner(username, avatar)')
          .eq('room_id', room.id);

        const mappedPlayers = (players || []).map((p: any) => ({
          id: p.user_id,
          username: p.profiles?.username || '',
          avatar: p.profiles?.avatar || '',
          position: p.position,
        }));

        // 加载 rounds 和 actions（用于首页积分和历史记录）
        const { data: rounds } = await supabase
          .from('rounds')
          .select('*')
          .eq('room_id', room.id)
          .order('round_number', { ascending: true });

        let roundsWithActions: any[] = [];
        if (rounds) {
          roundsWithActions = await Promise.all(rounds.map(async (r) => {
            const { data: actions } = await supabase
              .from('actions')
              .select('*')
              .eq('round_id', r.id)
              .order('sequence_num', { ascending: true });
            return { ...r, actions: actions || [] };
          }));
        }

        return normalizedRoom({ ...room, players: mappedPlayers, rounds: roundsWithActions });
      }));

      setRooms(roomsWithPlayers);
    } catch (e: any) {
      console.error('loadRooms crashed:', e.message);
      setRooms([]);
    }
  }, [user]);

  // 轮询房间列表（5秒）+ 页面恢复前台时立即刷新
  useEffect(() => {
    if (!user) return;
    loadRooms();
    const timer = setInterval(loadRooms, 5000);
    const onVisible = () => { if (document.visibilityState === 'visible') loadRooms(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [user, loadRooms]);

  // 轮询房间状态（3秒）+ 前台唤醒 + 检测结束通知
  useEffect(() => {
    if (!currentRoomId) return;
    const poll = async () => {
      const updated = await loadFullRoom(currentRoomId);
      if (updated) {
        // 检测房间刚结束（所有玩家都弹窗）- 直接算雀神存起来
        if (updated.isFinished && roomState && !roomState.isFinished) {
          const { name, score } = calcWinner(updated);
          setFinishedNotification({ roomId: updated.id, winnerName: name, winnerScore: score });
        }
        setRoomState(updated);
      }
    };
    poll();
    const timer = setInterval(poll, 3000);
    const onVisible = () => { if (document.visibilityState === 'visible') poll(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [currentRoomId, user?.id]);

  const createRoom = async (players: RemotePlayer[], config: { mode: string; baseScore: number }, dealerIndex: number): Promise<string> => {
    const roomId = 'rm_' + Date.now().toString(36);
    const playerIds = players.map(p => p.id);
    const positions = players.map(p => p.position);

    // 用 RPC 原子创建（绕过 RLS 确保数据一定写入）
    const { data: result, error } = await supabase.rpc('create_room_rpc', {
      p_room_id: roomId,
      p_config_json: JSON.stringify(config),
      p_dealer_index: dealerIndex,
      p_player_ids: playerIds,
      p_positions: positions,
      p_creator_id: user!.id,
    });

    if (error || !result?.success) {
      throw new Error(error?.message || '创建房间失败');
    }

    // 创建后立即进入房间
    setCurrentRoomId(roomId);
    await loadRooms();
    await enterRoom(roomId);
    return roomId;
  };

  const enterRoom = async (roomId: string) => {
    setCurrentRoomId(roomId);

    const fullRoom = await loadFullRoom(roomId);
    if (fullRoom) setRoomState(fullRoom);

    // 实时同步：监听 rounds 和 rooms 变化（不关注具体哪张表，有变化就刷新）
    if (channelRef.current) { channelRef.current.unsubscribe(); }

    const channel = supabase
      .channel(`room:${roomId}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'rounds', filter: `room_id=eq.${roomId}` },
        async () => {
          const updated = await loadFullRoom(roomId);
          if (updated) setRoomState(updated);
        }
      )
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
        async (payload) => {
          const updated = await loadFullRoom(roomId);
          if (updated) setRoomState(updated);
          if (payload.new?.is_finished) loadRooms();
        }
      )
      .subscribe();

    channelRef.current = channel;
  };

  const leaveRoom = () => {
    if (channelRef.current) {
      channelRef.current.unsubscribe();
      channelRef.current = null;
    }
    setCurrentRoomId(null);
    setRoomState(null);
  };

  const addAction = async (roomId: string, actionData: any): Promise<ActionResult> => {
    const { data: lr, error: lrErr } = await supabase
      .from('rounds').select('id, version, is_finished, round_number')
      .eq('room_id', roomId).order('round_number', { ascending: false }).limit(1).maybeSingle();

    if (lrErr) return { success: false, error: '数据库查询失败: ' + lrErr.message };
    if (!lr) return { success: false, error: '找不到该房间的轮次数据' };
    if (lr.is_finished) return { success: false, error: '当前轮次已结束，请刷新页面' };

    const isFinish = actionData.type === 'ZI_MO' || actionData.type === 'LIU_JU';
    const { data, error } = await supabase.rpc('submit_game_action', {
      p_room_id: roomId, p_round_id: lr.id, p_expected_version: lr.version,
      p_type: actionData.type, p_actor_id: actionData.actorId || null, p_target_id: actionData.targetId || null,
      p_score_changes: JSON.stringify(actionData.scoreChanges),
      p_details: actionData.details ? JSON.stringify(actionData.details) : null, p_is_finish: isFinish,
    });

    const updated = await loadFullRoom(roomId);
    if (updated) setRoomState(updated);

    if (error) return { success: false, error: '服务器错误: ' + error.message };
    if (!data?.success) return { success: false, error: '操作冲突: ' + (data?.error || '未知'), refresh: true };

    return { success: true };
  };

  const undoLastAction = async (roomId: string): Promise<boolean> => {
    const state = roomState || rooms.find(r => r.id === roomId);
    if (!state) return false;

    const currentRound = state.rounds[state.rounds.length - 1];
    if (!currentRound || currentRound.isFinished) return false;

    // Get the last action
    const { data: lastAction } = await supabase
      .from('actions')
      .select('*')
      .eq('round_id', currentRound.id)
      .order('sequence_num', { ascending: false })
      .limit(1)
      .single();

    if (!lastAction) return false;

    // Delete it and bump version
    const { error: delErr } = await supabase.from('actions').delete().eq('id', lastAction.id);
    if (delErr) return false;

    const { error: updErr } = await supabase
      .from('rounds')
      .update({ version: currentRound.version + 1 })
      .eq('id', currentRound.id);

    return !updErr;
  };

  const endRoom = async (roomId: string) => {
    if (channelRef.current) { channelRef.current.unsubscribe(); channelRef.current = null; }

    // 先标记最后一个未结束轮次
    const { data: lastRound } = await supabase
      .from('rounds')
      .select('id, is_finished')
      .eq('room_id', roomId)
      .order('round_number', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (lastRound && !lastRound.is_finished) {
      await supabase.from('rounds').update({ is_finished: true }).eq('id', lastRound.id);
    }

    // 标记房间结束
    await supabase.from('rooms').update({ is_finished: true }).eq('id', roomId);

    // 加载完整房间数据用于弹窗通知
    const fullRoom = await loadFullRoom(roomId);
    if (fullRoom) {
      const { name, score } = calcWinner(fullRoom);
      setFinishedNotification({ roomId: fullRoom.id, winnerName: name, winnerScore: score });
      // 保留 roomState 以便 GameView 弹窗，只标记结束
      setRoomState({ ...fullRoom, is_finished: true });
    }

    await loadRooms();
  };

  const deleteRoom = async (roomId: string) => {
    await supabase.from('rooms').delete().eq('id', roomId);
    await loadRooms();
  };

  const refreshRoom = async () => {
    if (currentRoomId) {
      const updated = await loadFullRoom(currentRoomId);
      if (updated) setRoomState(updated);
    }
  };

  const state = { rooms, currentRoomId, roomState };

  // 工具函数：从房间数据算出雀神
  function calcWinner(r: any) {
    const scores: Record<string, number> = {};
    (r.players || []).forEach((p: any) => scores[p.id] = 0);
    (r.rounds || []).forEach((rd: any) => {
      (rd.actions || []).forEach((a: any) => {
        const scJson = a.score_changes_json || a.scoreChanges;
        const changes = typeof scJson === 'string' ? JSON.parse(scJson) : (scJson || {});
        Object.entries(changes || {}).forEach(([pid, c]: any) => { scores[pid] = (scores[pid] || 0) + c; });
      });
    });
    let maxS = -Infinity, wid = '';
    Object.entries(scores).forEach(([pid, s]) => { if (s > maxS) { maxS = s; wid = pid; } });
    const w = (r.players || []).find((p: any) => p.id === wid);
    return { name: w?.username || '未知', score: maxS };
  }

  return (
    <StoreContext.Provider value={{
      state,
      rooms,
      currentRoomId,
      roomState,
      createRoom,
      enterRoom,
      leaveRoom,
      refreshRoom,
      addAction,
      undoLastAction,
      endRoom,
      deleteRoom,
      loadRooms,
      finishedNotification,
      clearFinishedNotification: () => setFinishedNotification(null),
    }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
