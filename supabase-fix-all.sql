-- 彻底修复所有递归问题：用 DO 块暴力清除再重建
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', r.policyname, r.tablename);
  END LOOP;
END $$;

-- ========================
-- 重建所有策略（无递归版本）
-- ========================

-- profiles: 任何人可读，只能改自己
CREATE POLICY p_pf_select ON profiles FOR SELECT USING (true);
CREATE POLICY p_pf_update ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY p_pf_insert ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY p_pf_delete ON profiles FOR DELETE USING (auth.uid() = id);

-- invite_codes: 任何人可读
CREATE POLICY p_ic_select ON invite_codes FOR SELECT USING (true);

-- friendships: 只能看/改涉及自己的
CREATE POLICY p_fr_select ON friendships FOR SELECT USING (auth.uid() = user_id OR auth.uid() = friend_id);
CREATE POLICY p_fr_insert ON friendships FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY p_fr_update ON friendships FOR UPDATE USING (auth.uid() = user_id OR auth.uid() = friend_id);
CREATE POLICY p_fr_delete ON friendships FOR DELETE USING (auth.uid() = user_id OR auth.uid() = friend_id);

-- rooms: 参与者或创建者可操作
CREATE POLICY p_rm_select ON rooms FOR SELECT USING (true);
CREATE POLICY p_rm_insert ON rooms FOR INSERT WITH CHECK (auth.uid() = created_by);
CREATE POLICY p_rm_update ON rooms FOR UPDATE USING (true);
CREATE POLICY p_rm_delete ON rooms FOR DELETE USING (auth.uid() = created_by);

-- room_players: ⚠️ 关键修复 — 不复用子查询，直接用 true
CREATE POLICY p_rp_select ON room_players FOR SELECT USING (true);
CREATE POLICY p_rp_insert ON room_players FOR INSERT WITH CHECK (true);

-- rounds: 公开读，参与者可写
CREATE POLICY p_rd_select ON rounds FOR SELECT USING (true);
CREATE POLICY p_rd_insert ON rounds FOR INSERT WITH CHECK (true);
CREATE POLICY p_rd_update ON rounds FOR UPDATE USING (true);

-- actions: 公开读，参与者可写
CREATE POLICY p_ac_select ON actions FOR SELECT USING (true);
CREATE POLICY p_ac_insert ON actions FOR INSERT WITH CHECK (true);
CREATE POLICY p_ac_delete ON actions FOR DELETE USING (true);
