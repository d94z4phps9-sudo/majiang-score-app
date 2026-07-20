-- ========================================
-- Part 2: Functions & Triggers
-- 在上面那个 SQL 成功运行后，再运行这个
-- ========================================

-- 1. 自动创建 profile（注册时触发）
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql AS $$
DECLARE
  v_username TEXT;
  v_uid TEXT;
BEGIN
  -- 从 email 提取用户名（格式: username@majiang.app）
  v_username := split_part(NEW.email, '@', 1);

  -- 生成 8 位 UID
  LOOP
    v_uid := floor(10000000 + random() * 90000000)::TEXT;
    IF NOT EXISTS (SELECT 1 FROM profiles WHERE uid = v_uid) THEN
      EXIT;
    END IF;
  END LOOP;

  INSERT INTO profiles (id, uid, username, avatar, created_at)
  VALUES (NEW.id, v_uid, v_username, '',
    (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- 2. 验证并使用邀请码
CREATE OR REPLACE FUNCTION use_invite_code(p_code TEXT)
RETURNS BOOLEAN
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql AS $$
DECLARE
  v_record RECORD;
BEGIN
  SELECT * INTO v_record FROM invite_codes WHERE code = p_code;
  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;
  IF v_record.max_uses > 0 AND v_record.used_count >= v_record.max_uses THEN
    RETURN FALSE;
  END IF;
  UPDATE invite_codes SET used_count = used_count + 1 WHERE code = p_code;
  RETURN TRUE;
END;
$$;

-- 3. 原子提交游戏操作（带版本号乐观锁）
CREATE OR REPLACE FUNCTION submit_game_action(
  p_room_id TEXT,
  p_round_id TEXT,
  p_expected_version INT,
  p_type TEXT,
  p_actor_id UUID,
  p_target_id UUID,
  p_score_changes TEXT,
  p_details TEXT,
  p_is_finish BOOLEAN
)
RETURNS JSON
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql AS $$
DECLARE
  v_round RECORD;
  v_room RECORD;
  v_action_id TEXT;
  v_seq_num INT;
  v_new_dealer INT;
BEGIN
  -- 查轮次
  SELECT * INTO v_round FROM rounds WHERE id = p_round_id;
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', '轮次不存在');
  END IF;

  -- 乐观锁检查
  IF v_round.version != p_expected_version THEN
    RETURN json_build_object('success', false, 'error', '版本冲突');
  END IF;

  IF v_round.is_finished THEN
    RETURN json_build_object('success', false, 'error', '本轮已结束');
  END IF;

  -- 查房间
  SELECT * INTO v_room FROM rooms WHERE id = p_room_id;
  IF v_room.is_finished THEN
    RETURN json_build_object('success', false, 'error', '房间已结束');
  END IF;

  v_seq_num := v_round.version + 1;
  v_action_id := 'a_' || floor(extract(epoch from now()) * 1000)::TEXT;

  -- 插入操作
  INSERT INTO actions (id, round_id, type, actor_id, target_id,
    score_changes_json, details_json, sequence_num, timestamp)
  VALUES (v_action_id, p_round_id, p_type, p_actor_id, p_target_id,
    p_score_changes, p_details, v_seq_num,
    (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT);

  -- 更新版本
  UPDATE rounds SET version = v_seq_num, is_finished = p_is_finish
  WHERE id = p_round_id;

  -- 本轮结束 → 开下一轮
  IF p_is_finish THEN
    INSERT INTO rounds (id, room_id, round_number, version, is_finished, created_at)
    VALUES ('r_' || floor(extract(epoch from now()) * 1000)::TEXT,
      p_room_id, v_round.round_number + 1, 0, FALSE,
      (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT);
  END IF;

  -- 自摸时更新庄家
  IF p_type = 'ZI_MO' AND p_actor_id IS NOT NULL THEN
    SELECT CASE position
      WHEN 'EAST' THEN 0 WHEN 'SOUTH' THEN 1
      WHEN 'WEST' THEN 2 WHEN 'NORTH' THEN 3
    END INTO v_new_dealer
    FROM room_players WHERE room_id = p_room_id AND user_id = p_actor_id;
    IF FOUND THEN
      UPDATE rooms SET current_dealer_index = v_new_dealer WHERE id = p_room_id;
    END IF;
  END IF;

  RETURN json_build_object('success', true, 'action_id', v_action_id);
END;
$$;
