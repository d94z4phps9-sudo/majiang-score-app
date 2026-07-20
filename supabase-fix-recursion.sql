-- 修复 room_players 无限递归
-- room_players 自己查自己导致死循环，改为简单策略
DROP POLICY IF EXISTS rp_select ON room_players;
DROP POLICY IF EXISTS rp_insert ON room_players;
DROP POLICY IF EXISTS room_players_select ON room_players;
DROP POLICY IF EXISTS room_players_insert ON room_players;
DROP POLICY IF EXISTS all_access_room_players ON room_players;

-- SELECT: 登录用户可读（知道谁在哪个房间不敏感，真正的安全在 rooms/actions 层）
CREATE POLICY rp_select ON room_players FOR SELECT USING (auth.role() = 'authenticated');

-- INSERT: 只有房主能添加玩家
CREATE POLICY rp_insert ON room_players FOR INSERT
WITH CHECK (EXISTS (SELECT 1 FROM rooms WHERE id = room_players.room_id AND created_by = auth.uid()));

-- 同时修复 rooms 的 UPDATE 策略（也引用了 room_players）
DROP POLICY IF EXISTS rooms_update ON rooms;
DROP POLICY IF EXISTS rooms_update_player ON rooms;
DROP POLICY IF EXISTS all_access_rooms ON rooms;

CREATE POLICY rooms_update ON rooms FOR UPDATE
USING (EXISTS (SELECT 1 FROM room_players WHERE room_id = rooms.id AND user_id = auth.uid()));
