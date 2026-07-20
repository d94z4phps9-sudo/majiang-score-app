// 本地开发 API — 仅在 dev 使用，不部署到生产
import { createServer } from 'http';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { resolve } from 'path';

config({ path: resolve('.env.local') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !serviceKey) {
  console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_KEY in .env.local');
  process.exit(1);
}

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// 简易限流
const rateMap = new Map();
function checkRateLimit(ip) {
  const now = Date.now();
  const window = 60_000;
  if (!rateMap.has(ip)) rateMap.set(ip, []);
  const timestamps = rateMap.get(ip).filter(t => now - t < window);
  timestamps.push(now);
  rateMap.set(ip, timestamps);
  return timestamps.length <= 5; // dev 环境放宽到 5 次/分钟
}

const server = createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', 'http://localhost:3000');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200); res.end();
    return;
  }

  if (req.method === 'POST' && req.url === '/api/register') {
    const ip = req.socket.remoteAddress || 'local';
    if (!checkRateLimit(ip)) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: '请求过于频繁' }));
      return;
    }

    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 1024) body = body.slice(0, 1024); });
    req.on('end', async () => {
      try {
        const { username, password, inviteCode } = JSON.parse(body);

        if (!username || !password || !inviteCode) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: '请填写所有字段' }));
          return;
        }

        if (username.length < 2 || username.length > 20) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: '用户名需2-20个字符' }));
          return;
        }

        if (password.length < 6 || password.length > 128) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: '密码长度无效' }));
          return;
        }

        // 原子操作：验证并扣减邀请码
        const { data: codeOk, error: rpcError } = await admin.rpc('use_invite_code', { p_code: inviteCode.toUpperCase() });
        if (rpcError || !codeOk) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: '邀请码无效或已用尽' }));
          return;
        }

        // 检查用户名
        const { data: existing } = await admin.from('profiles').select('id').eq('username', username).maybeSingle();
        if (existing) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: '用户名已被注册' }));
          return;
        }

        const safeEmail = `u${Date.now().toString(36)}@mj.local`;
        const { data: userData, error: userError } = await admin.auth.admin.createUser({
          email: safeEmail, password, email_confirm: true,
        });

        if (userError) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: '注册失败' }));
          return;
        }

        await new Promise(r => setTimeout(r, 500));
        await admin.from('profiles').update({ email: safeEmail }).eq('id', userData.user.id);
        const { data: profile } = await admin.from('profiles').select('uid').eq('id', userData.user.id).maybeSingle();

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, userId: userData.user.id, uid: profile?.uid || '', username, email: safeEmail }));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: '服务器错误' }));
      }
    });
    return;
  }

  res.writeHead(404); res.end('Not found');
});

server.listen(3001, () => console.log('🔧 Dev API on http://localhost:3001'));
