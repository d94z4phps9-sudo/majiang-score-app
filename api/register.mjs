// Vercel Serverless Function — 安全注册用户（支持中文用户名）
import { createClient } from '@supabase/supabase-js';

const rateMap = new Map();
function checkRateLimit(ip) {
  const now = Date.now(), window = 60_000;
  if (!rateMap.has(ip)) rateMap.set(ip, []);
  const timestamps = rateMap.get(ip).filter(t => now - t < window);
  timestamps.push(now); rateMap.set(ip, timestamps);
  for (const [key, times] of rateMap) rateMap.set(key, times.filter(t => now - t < window));
  return timestamps.length <= 3;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) return res.status(429).json({ error: '请求过于频繁' });

  const { username, password, inviteCode } = req.body || {};
  if (!username || !password || !inviteCode) return res.status(400).json({ error: '请填写所有字段' });
  if (username.length < 2 || username.length > 20) return res.status(400).json({ error: '用户名需2-20个字符' });
  if (password.length < 6 || password.length > 128) return res.status(400).json({ error: '密码长度6-128位' });

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_KEY;
  if (!serviceKey || !supabaseUrl) return res.status(500).json({ error: '服务未配置' });

  const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

  try {
    const code = inviteCode.toUpperCase();
    const { data: codeOk, error: rpcError } = await admin.rpc('use_invite_code', { p_code: code });
    if (rpcError || !codeOk) return res.status(400).json({ error: '邀请码无效或已用尽' });

    const { data: existing } = await admin.from('profiles').select('id').eq('username', username).maybeSingle();
    if (existing) return res.status(400).json({ error: '该用户名已被注册' });

    // 🔑 关键：生成安全的英文邮箱，支持中文用户名
    const safeEmail = `u${Date.now().toString(36)}@mj.local`;

    const { data: userData, error: userError } = await admin.auth.admin.createUser({
      email: safeEmail, password, email_confirm: true, user_metadata: { username },
    });
    if (userError) return res.status(400).json({ error: '注册失败，请重试' });

    // 触发器已同步创建 profile，直接更新 username + email 即可
    const { error: updErr } = await admin.from('profiles').update({
      username: username,
      email: safeEmail,
    }).eq('id', userData.user.id);

    // 读回 UID
    const { data: profile } = await admin.from('profiles').select('uid').eq('id', userData.user.id).maybeSingle();

    return res.status(200).json({ success: true, userId: userData.user.id, uid: profile?.uid || '', username, email: safeEmail });
  } catch (e) {
    return res.status(500).json({ error: '服务器错误' });
  }
}
