-- 中文用户名支持：给 profiles 加 email 列，用于 username→email 查找
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS email TEXT;
