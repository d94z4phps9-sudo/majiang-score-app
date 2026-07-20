import { createClient } from '@supabase/supabase-js';

// 🔑 保护：部分移动端浏览器 localStorage 会抛异常，这里安全化处理
const safeStorage = {
  getItem(key: string): string | null {
    try { return localStorage.getItem(key || ''); } catch { return null; }
  },
  setItem(key: string, value: string): void {
    try { localStorage.setItem(key || '', value); } catch {}
  },
  removeItem(key: string): void {
    try { localStorage.removeItem(key || ''); } catch {}
  },
};

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL || '',
  import.meta.env.VITE_SUPABASE_ANON_KEY || '',
  {
    auth: {
      storage: safeStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
    realtime: { params: { eventsPerSecond: 10 } },
  },
);

export function generateUid(): string {
  return String(Math.floor(10000000 + Math.random() * 90000000));
}
