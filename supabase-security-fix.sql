-- 安全修复 v3: 手动逐条替换策略
-- 在 Supabase SQL Editor 中运行

-- ===== profiles =====
DROP POLICY IF EXISTS all_access_profiles ON profiles;
DROP POLICY IF EXISTS profiles_insert_register ON profiles;
DROP POLICY IF EXISTS profiles_select_auth ON profiles;
DROP POLICY IF EXISTS profiles_update_own ON profiles;
DROP POLICY IF EXISTS profiles_select ON profiles;
DROP POLICY IF EXISTS profiles_update ON profiles;
DROP POLICY IF EXISTS profiles_insert ON profiles;
DROP POLICY IF EXISTS profiles_delete ON profiles;

CREATE POLICY p1 ON profiles FOR SELECT USING (true);
CREATE POLICY p2 ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY p3 ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY p4 ON profiles FOR DELETE USING (auth.uid() = id);

-- ===== friendships =====
DROP POLICY IF EXISTS all_access_friendships ON friendships;
DROP POLICY IF EXISTS friends_select ON friendships;
DROP POLICY IF EXISTS friends_insert ON friendships;
DROP POLICY IF EXISTS friends_update ON friendships;
DROP POLICY IF EXISTS friends_delete ON friendships;

CREATE POLICY f1 ON friendships FOR SELECT USING (auth.uid() = user_id OR auth.uid() = friend_id);
CREATE POLICY f2 ON friendships FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY f3 ON friendships FOR UPDATE USING (auth.uid() = user_id OR auth.uid() = friend_id);
CREATE POLICY f4 ON friendships FOR DELETE USING (auth.uid() = user_id OR auth.uid() = friend_id);

-- ===== rooms =====
DROP POLICY IF EXISTS all_access_rooms ON rooms;
DROP POLICY IF EXISTS rooms_select ON rooms;
DROP POLICY IF EXISTS rooms_insert ON rooms;
DROP POLICY IF EXISTS rooms_update ON rooms;
DROP POLICY IF EXISTS rooms_delete ON rooms;
DROP POLICY IF EXISTS rooms_select_player ON rooms;
DROP POLICY IF EXISTS rooms_insert_creator ON rooms;
DROP POLICY IF EXISTS rooms_update_player ON rooms;
DROP POLICY IF EXISTS rooms_delete_creator ON rooms;

CREATE POLICY rm1 ON rooms FOR SELECT USING (EXISTS (SELECT 1 FROM room_players WHERE room_id = rooms.id AND user_id = auth.uid()));
CREATE POLICY rm2 ON rooms FOR INSERT WITH CHECK (auth.uid() = created_by);
CREATE POLICY rm3 ON rooms FOR UPDATE USING (EXISTS (SELECT 1 FROM room_players WHERE room_id = rooms.id AND user_id = auth.uid()));
CREATE POLICY rm4 ON rooms FOR DELETE USING (auth.uid() = created_by);

-- ===== room_players =====
DROP POLICY IF EXISTS all_access_room_players ON room_players;
DROP POLICY IF EXISTS room_players_select ON room_players;
DROP POLICY IF EXISTS room_players_insert ON room_players;
DROP POLICY IF EXISTS rp_select ON room_players;
DROP POLICY IF EXISTS rp_insert ON room_players;

CREATE POLICY rp1 ON room_players FOR SELECT USING (EXISTS (SELECT 1 FROM room_players x WHERE x.room_id = room_players.room_id AND x.user_id = auth.uid()));
CREATE POLICY rp2 ON room_players FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM rooms WHERE id = room_players.room_id AND created_by = auth.uid()));

-- ===== rounds =====
DROP POLICY IF EXISTS all_access_rounds ON rounds;
DROP POLICY IF EXISTS rounds_select ON rounds;
DROP POLICY IF EXISTS rounds_insert ON rounds;
DROP POLICY IF EXISTS rounds_update ON rounds;
DROP POLICY IF EXISTS rounds_select_player ON rounds;
DROP POLICY IF EXISTS rounds_insert_player ON rounds;
DROP POLICY IF EXISTS rounds_update_player ON rounds;

CREATE POLICY rd1 ON rounds FOR SELECT USING (EXISTS (SELECT 1 FROM room_players WHERE room_id = rounds.room_id AND user_id = auth.uid()));
CREATE POLICY rd2 ON rounds FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM room_players WHERE room_id = rounds.room_id AND user_id = auth.uid()));
CREATE POLICY rd3 ON rounds FOR UPDATE USING (EXISTS (SELECT 1 FROM room_players WHERE room_id = rounds.room_id AND user_id = auth.uid()));

-- ===== actions =====
DROP POLICY IF EXISTS all_access_actions ON actions;
DROP POLICY IF EXISTS actions_select ON actions;
DROP POLICY IF EXISTS actions_insert ON actions;
DROP POLICY IF EXISTS actions_delete ON actions;
DROP POLICY IF EXISTS actions_select_player ON actions;
DROP POLICY IF EXISTS actions_insert_player ON actions;
DROP POLICY IF EXISTS actions_delete_player ON actions;

CREATE POLICY a1 ON actions FOR SELECT USING (EXISTS (SELECT 1 FROM rounds r JOIN room_players rp ON rp.room_id = r.room_id WHERE r.id = actions.round_id AND rp.user_id = auth.uid()));
CREATE POLICY a2 ON actions FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM rounds r JOIN room_players rp ON rp.room_id = r.room_id WHERE r.id = actions.round_id AND rp.user_id = auth.uid()));
CREATE POLICY a3 ON actions FOR DELETE USING (EXISTS (SELECT 1 FROM rounds r JOIN room_players rp ON rp.room_id = r.room_id WHERE r.id = actions.round_id AND rp.user_id = auth.uid()));

-- ===== RPC 函数更新 =====
CREATE OR REPLACE FUNCTION use_invite_code(p_code TEXT)
RETURNS BOOLEAN SECURITY DEFINER SET search_path = public LANGUAGE plpgsql AS $$
DECLARE v_record RECORD;
BEGIN
  SELECT * INTO v_record FROM invite_codes WHERE code = p_code FOR UPDATE;
  IF NOT FOUND THEN RETURN FALSE; END IF;
  IF v_record.max_uses > 0 AND v_record.used_count >= v_record.max_uses THEN RETURN FALSE; END IF;
  UPDATE invite_codes SET used_count = used_count + 1 WHERE code = p_code;
  RETURN TRUE;
END; $$;

CREATE OR REPLACE FUNCTION submit_game_action(
  p_room_id TEXT, p_round_id TEXT, p_expected_version INT,
  p_type TEXT, p_actor_id UUID, p_target_id UUID,
  p_score_changes TEXT, p_details TEXT, p_is_finish BOOLEAN
)
RETURNS JSON SECURITY DEFINER SET search_path = public LANGUAGE plpgsql AS $$
DECLARE
  v_round RECORD; v_room RECORD; v_action_id TEXT;
  v_seq_num INT; v_new_dealer INT; v_is_player BOOLEAN;
BEGIN
  SELECT EXISTS (SELECT 1 FROM room_players WHERE room_id = p_room_id AND user_id = auth.uid()) INTO v_is_player;
  IF NOT v_is_player THEN RETURN json_build_object('success', false, 'error', '你不是该房间的参与者'); END IF;
  SELECT * INTO v_round FROM rounds WHERE id = p_round_id FOR UPDATE;
  IF NOT FOUND THEN RETURN json_build_object('success', false, 'error', '轮次不存在'); END IF;
  IF v_round.version != p_expected_version THEN RETURN json_build_object('success', false, 'error', '版本冲突'); END IF;
  IF v_round.is_finished THEN RETURN json_build_object('success', false, 'error', '本轮已结束'); END IF;
  SELECT * INTO v_room FROM rooms WHERE id = p_room_id;
  IF v_room.is_finished THEN RETURN json_build_object('success', false, 'error', '房间已结束'); END IF;
  v_seq_num := v_round.version + 1;
  v_action_id := 'a_' || floor(extract(epoch from now()) * 1000)::TEXT;
  INSERT INTO actions (id, round_id, type, actor_id, target_id, score_changes_json, details_json, sequence_num, timestamp)
  VALUES (v_action_id, p_round_id, p_type, p_actor_id, p_target_id, p_score_changes, p_details, v_seq_num, (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT);
  UPDATE rounds SET version = v_seq_num, is_finished = p_is_finish WHERE id = p_round_id;
  IF p_is_finish THEN
    INSERT INTO rounds (id, room_id, round_number, version, is_finished, created_at)
    VALUES ('r_' || floor(extract(epoch from now()) * 1000)::TEXT, p_room_id, v_round.round_number + 1, 0, FALSE, (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT);
  END IF;
  IF p_type = 'ZI_MO' AND p_actor_id IS NOT NULL THEN
    SELECT CASE position WHEN 'EAST' THEN 0 WHEN 'SOUTH' THEN 1 WHEN 'WEST' THEN 2 WHEN 'NORTH' THEN 3 END
    INTO v_new_dealer FROM room_players WHERE room_id = p_room_id AND user_id = p_actor_id;
    IF FOUND THEN UPDATE rooms SET current_dealer_index = v_new_dealer WHERE id = p_room_id; END IF;
  END IF;
  RETURN json_build_object('success', true, 'action_id', v_action_id);
END; $$;
