-- ========================================
-- 红中麻将计分 Supabase 数据库迁移
-- 在 SQL Editor 中一次性运行
-- ========================================

-- 1. 用户资料表
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  uid TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE NOT NULL,
  avatar TEXT DEFAULT '',
  created_at BIGINT NOT NULL
);

-- 2. 邀请码表
CREATE TABLE IF NOT EXISTS invite_codes (
  code TEXT PRIMARY KEY,
  max_uses INT DEFAULT 1,
  used_count INT DEFAULT 0,
  created_at BIGINT NOT NULL
);

INSERT INTO invite_codes (code, max_uses, used_count, created_at) VALUES
  ('MAHJONG2024', 50, 0, 1700000000000),
  ('HONGZHONG888', 50, 0, 1700000000000),
  ('GUANGDONG168', 50, 0, 1700000000000),
  ('FRIEND2024', 50, 0, 1700000000000),
  ('MAHJONGVIP', 50, 0, 1700000000000),
  ('PLAYTOGETHER', 50, 0, 1700000000000)
ON CONFLICT (code) DO NOTHING;

-- 3. 好友关系表
CREATE TABLE IF NOT EXISTS friendships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  friend_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at BIGINT NOT NULL,
  UNIQUE(user_id, friend_id)
);

CREATE INDEX IF NOT EXISTS idx_friendships_user ON friendships(user_id);
CREATE INDEX IF NOT EXISTS idx_friendships_friend ON friendships(friend_id);

-- 4. 房间表
CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  config_json TEXT NOT NULL,
  is_finished BOOLEAN DEFAULT FALSE,
  current_dealer_index INT DEFAULT 0,
  created_by UUID NOT NULL,
  created_at BIGINT NOT NULL
);

-- 5. 房间玩家
CREATE TABLE IF NOT EXISTS room_players (
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  position TEXT NOT NULL,
  PRIMARY KEY (room_id, user_id)
);

-- 6. 轮次
CREATE TABLE IF NOT EXISTS rounds (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  round_number INT NOT NULL,
  version INT DEFAULT 0,
  is_finished BOOLEAN DEFAULT FALSE,
  created_at BIGINT NOT NULL
);

-- 7. 操作记录
CREATE TABLE IF NOT EXISTS actions (
  id TEXT PRIMARY KEY,
  round_id TEXT NOT NULL REFERENCES rounds(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  actor_id UUID,
  target_id UUID,
  score_changes_json TEXT DEFAULT '{}',
  details_json TEXT,
  sequence_num INT NOT NULL,
  timestamp BIGINT NOT NULL
);

-- ========================================
-- RLS 策略（全部打开，公开读写）
-- 业余项目够用，安全由 Supabase Auth 保证
-- ========================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE invite_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE room_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE actions ENABLE ROW LEVEL SECURITY;

-- 所有表：登录用户可读写
CREATE POLICY "all_access_profiles" ON profiles FOR ALL USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "all_read_invite_codes" ON invite_codes FOR SELECT USING (true);
CREATE POLICY "all_access_friendships" ON friendships FOR ALL USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "all_access_rooms" ON rooms FOR ALL USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "all_access_room_players" ON room_players FOR ALL USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "all_access_rounds" ON rounds FOR ALL USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "all_access_actions" ON actions FOR ALL USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
