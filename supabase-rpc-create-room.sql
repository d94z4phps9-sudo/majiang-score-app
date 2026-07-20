-- 原子创建房间（绕过 RLS）
CREATE OR REPLACE FUNCTION create_room_rpc(
  p_room_id TEXT, p_config_json TEXT, p_dealer_index INT,
  p_player_ids UUID[], p_positions TEXT[], p_creator_id UUID
)
RETURNS JSON
SECURITY DEFINER SET search_path = public
LANGUAGE plpgsql AS $$
DECLARE
  v_round_id TEXT;
  v_now BIGINT;
  i INT;
BEGIN
  v_now := (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT;
  v_round_id := 'r_' || floor(extract(epoch from now()) * 1000)::TEXT;

  -- 插入房间
  INSERT INTO rooms (id, config_json, is_finished, current_dealer_index, created_by, created_at)
  VALUES (p_room_id, p_config_json, FALSE, p_dealer_index, p_creator_id, v_now);

  -- 插入玩家
  FOR i IN 1..array_length(p_player_ids, 1) LOOP
    INSERT INTO room_players (room_id, user_id, position)
    VALUES (p_room_id, p_player_ids[i], p_positions[i]);
  END LOOP;

  -- 插入第一轮
  INSERT INTO rounds (id, room_id, round_number, version, is_finished, created_at)
  VALUES (v_round_id, p_room_id, 1, 0, FALSE, v_now);

  RETURN json_build_object('success', true, 'room_id', p_room_id, 'round_id', v_round_id);
END;
$$;
