import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { PROFILE_ROLES, type Profile, type ProfileRole } from '@btnsg/shared';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { setChangeAuthor } from '../api/changeRequests';

// Chế độ demo (không có Supabase): thử giao diện từng vai trò bằng ?demoRole=linhvu|truyenthong|quiz|bdh (nhớ trong tab).
const demoRole = (): ProfileRole => {
  const fromUrl = new URLSearchParams(window.location.search).get('demoRole');
  if (fromUrl) sessionStorage.setItem('demoRole', fromUrl);
  const role = (fromUrl ?? sessionStorage.getItem('demoRole') ?? 'admin') as ProfileRole;
  return PROFILE_ROLES.includes(role) ? role : 'admin';
};
const toRole = (value: unknown): ProfileRole => (PROFILE_ROLES.includes(value as ProfileRole) ? (value as ProfileRole) : 'linhvu');

const DEMO_PROFILE: Profile = {
  id: 'demo-admin',
  email: 'demo@btnsg.local',
  fullName: 'Quản trị (demo)',
  role: isSupabaseConfigured ? 'admin' : demoRole(),
  approved: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

type AuthContextValue = {
  /** Đang khôi phục phiên đăng nhập. */
  loading: boolean;
  /** Không có cấu hình Supabase — chạy demo/local, bỏ qua đăng nhập. */
  isDemo: boolean;
  isAuthenticated: boolean;
  profile: Profile | null;
  isAdmin: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (fullName: string, email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** Hồ sơ chờ duyệt — khi trigger tạo profile chưa chạy xong. */
const pendingProfile = (userId: string, email: string): Profile => ({
  id: userId,
  email,
  fullName: email,
  role: 'linhvu',
  approved: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

// Lưu hồ sơ của lần đăng nhập trước để lần sau mở dashboard hiện ngay (chỉ dùng cho giao diện;
// dữ liệu vẫn do RLS ở Supabase bảo vệ). Đăng xuất là xoá.
const PROFILE_CACHE_KEY = 'btnsg-profile';
const readCachedProfile = (): Profile | null => {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_CACHE_KEY) ?? 'null') as Profile | null;
  } catch {
    return null;
  }
};
const writeCachedProfile = (value: Profile | null) => {
  try {
    if (value) localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(value));
    else localStorage.removeItem(PROFILE_CACHE_KEY);
  } catch {
    /* không lưu được thì lần sau chờ tải như cũ */
  }
};

const fetchProfile = async (userId: string, email: string): Promise<Profile> => {
  const { data, error } = await supabase!.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  if (data) {
    return {
      id: data.id,
      email: data.email ?? email,
      fullName: data.full_name ?? email,
      role: toRole(data.role),
      approved: Boolean(data.approved),
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }
  // Trigger tạo profile có thể chưa chạy xong — trả về hồ sơ chờ duyệt.
  return pendingProfile(userId, email);
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [profile, setProfile] = useState<Profile | null>(isSupabaseConfigured ? null : DEMO_PROFILE);
  // Các hàm ghi nội dung (api/) cần biết ai đang đăng nhập để gửi chờ duyệt — đặt ngay khi render
  // (trước effect của màn hình con, vốn chạy trước effect của Provider).
  setChangeAuthor(profile?.approved ? profile : null);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    const client = supabase;
    let cancelled = false;
    let loadedFor: string | null = null;

    // Chỉ nghe onAuthStateChange: nó phát INITIAL_SESSION ngay khi khôi phục xong phiên (kể cả làm mới token),
    // nên không cần gọi getSession riêng — trước đây hồ sơ bị tải 2–5 lần mỗi lần mở trang.
    const { data: subscription } = client.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        loadedFor = null;
        writeCachedProfile(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      const { id, email } = session.user;
      // Có hồ sơ lưu từ lần trước của đúng người này → hiện dashboard ngay, cập nhật lại ở nền.
      const cached = readCachedProfile();
      if (cached?.id === id) {
        setProfile(cached);
        setLoading(false);
      }
      if (loadedFor === id) return; // TOKEN_REFRESHED… cùng người: không tải lại hồ sơ
      loadedFor = id;
      // Không gọi Supabase trực tiếp trong callback (giữ khoá auth) — đẩy sang lượt sau.
      window.setTimeout(async () => {
        const loaded = await fetchProfile(id, email ?? '').catch(() => cached ?? pendingProfile(id, email ?? ''));
        if (cancelled) return;
        writeCachedProfile(loaded);
        setProfile(loaded);
        setLoading(false);
      }, 0);
    });

    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string): Promise<string | null> => {
    if (!supabase) return null;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return error.message === 'Invalid login credentials' ? 'Email hoặc mật khẩu không đúng.' : error.message;
    return null;
  };

  const signUp = async (fullName: string, email: string, password: string): Promise<string | null> => {
    if (!supabase) return null;
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (error) return error.message;
    return null;
  };

  const signOut = async (): Promise<void> => {
    if (!supabase) return;
    await supabase.auth.signOut();
    writeCachedProfile(null);
    setProfile(null);
  };

  const refreshProfile = async (): Promise<void> => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    if (data.session?.user) {
      const loaded = await fetchProfile(data.session.user.id, data.session.user.email ?? '');
      writeCachedProfile(loaded);
      setProfile(loaded);
    }
  };

  const value: AuthContextValue = {
    loading,
    isDemo: !isSupabaseConfigured,
    isAuthenticated: profile !== null,
    profile,
    isAdmin: profile?.role === 'admin',
    signIn,
    signUp,
    signOut,
    refreshProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth phải dùng bên trong AuthProvider');
  return context;
};
