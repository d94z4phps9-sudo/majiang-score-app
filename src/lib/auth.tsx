import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase, generateUid } from './supabase';
import type { User, Session } from '@supabase/supabase-js';

interface Profile {
  id: string;
  uid: string;
  username: string;
  avatar: string;
}

interface AuthContextType {
  user: Profile | null;
  session: Session | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string, inviteCode: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: { username?: string; avatar?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check current session
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) {
        loadProfile(data.session.user.id);
      } else {
        setLoading(false);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (newSession) {
        loadProfile(newSession.user.id);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const loadProfile = async (userId: string) => {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (data) {
        setProfile(data);
      }
    } catch (e) {
      console.error('Failed to load profile', e);
    } finally {
      setLoading(false);
    }
  };

  const login = async (username: string, password: string) => {
    // 先查该用户名对应的安全邮箱
    const { data: profile } = await supabase
      .from('profiles')
      .select('email')
      .eq('username', username)
      .maybeSingle();

    // 兼容老用户（没有email字段）：用旧格式
    const email = profile?.email || `${username}@majiang.app`;

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      throw new Error('用户名或密码错误');
    }
    // Profile is loaded via onAuthStateChange
  };

  const register = async (username: string, password: string, inviteCode: string) => {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, inviteCode }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || '注册失败');
    }

    // 用API返回的安全邮箱登录
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: data.email,
      password,
    });

    if (authError) {
      throw new Error('注册成功但登录失败，请返回登录页重试');
    }

    if (!authData.session) {
      throw new Error('注册成功但未能创建会话，请返回登录页手动登录');
    }

    setProfile({
      id: data.userId,
      uid: data.uid,
      username: data.username,
      avatar: '',
    });
    setLoading(false);
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setProfile(null);
  };

  const updateProfile = async (data: { username?: string; avatar?: string }) => {
    if (!profile) throw new Error('未登录');

    if (data.username) {
      if (data.username.length < 2 || data.username.length > 20) {
        throw new Error('用户名长度需在 2-20 个字符之间');
      }
      const { data: existing } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', data.username)
        .neq('id', profile.id)
        .single();
      if (existing) throw new Error('该用户名已被使用');
    }

    const updates: any = {};
    if (data.username) updates.username = data.username;
    if (data.avatar !== undefined) updates.avatar = data.avatar;

    const { error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', profile.id);

    if (error) throw new Error(error.message);

    setProfile({ ...profile, ...updates });
  };

  return (
    <AuthContext.Provider value={{ user: profile, session, loading, login, register, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
