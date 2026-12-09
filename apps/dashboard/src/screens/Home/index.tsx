import { useEffect, useState } from 'react';
import type { Program } from '@btnsg/shared';
import { programApi } from '../../api/resourceApi';
import { useAuth } from '../../auth/AuthContext';
import { fetchStorageUsage, type StorageUsage } from '../../lib/images';
import { supabase } from '../../lib/supabase';
import PageHeader from '../../components/PageHeader';
import HomeWelcome from './components/HomeWelcome';
import HomeTodos, { type Counts } from './components/HomeTodos';
import HomeQuickActions from './components/HomeQuickActions';
import HomeHealth from './components/HomeHealth';

type Snapshot = {
  counts: Counts | null;
  dbRatio: number | null;
  r2: StorageUsage | null;
  program: Program | null | undefined; // undefined = chưa đọc được
  views7: number | null;
};

const WELCOME_KEY = 'btnsg-welcome-hidden';
const pad = (n: number) => String(n).padStart(2, '0');

/** Chúa Nhật gần nhất tính từ hôm nay (giờ Việt Nam); hôm nay là CN thì lấy hôm nay. */
const nextSunday = (): Date => {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date()).split('-').map(Number);
  const day = new Date(y, m - 1, d);
  day.setDate(d + ((7 - day.getDay()) % 7));
  return day;
};
const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const HomeScreen = () => {
  const { profile, isDemo } = useAuth();
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [welcome, setWelcome] = useState(() => {
    try {
      return localStorage.getItem(WELCOME_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const sunday = nextSunday();

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [usage, r2, programs, analytics] = await Promise.all([
        supabase ? supabase.rpc('admin_usage') : null,
        fetchStorageUsage(),
        programApi.getList().catch(() => undefined),
        supabase ? supabase.rpc('analytics_summary', { days: 7 }) : null,
      ]);
      if (!alive) return;
      const admin = usage && !usage.error ? (usage.data as { db_bytes: number; counts: Counts }) : null;
      setSnap({
        counts: admin?.counts ?? null,
        dbRatio: admin ? admin.db_bytes / (500 * 1024 * 1024) : null,
        r2,
        program: programs === undefined ? undefined : programs.find((p) => p.date === isoDate(sunday)) ?? null,
        views7: analytics && !analytics.error ? (analytics.data as { totals?: { views?: number } })?.totals?.views ?? null : null,
      });
    };
    load();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hideWelcome = () => {
    setWelcome(false);
    try {
      localStorage.setItem(WELCOME_KEY, '1');
    } catch {
      /* chỉ là tiện ích, không lưu được cũng không sao */
    }
  };

  const sundayLabel = `CN ${pad(sunday.getDate())}/${pad(sunday.getMonth() + 1)}`;
  const name = isDemo ? undefined : profile?.fullName?.trim();

  return (
    <div className="home">
      <PageHeader
        title={name ? `Chào ${name}` : 'Bắt đầu'}
        subtitle="Việc đang chờ và các nút đăng nhanh. Mọi mục khác nằm trong menu."
      />

      {welcome && <HomeWelcome onHide={hideWelcome} />}
      <HomeTodos counts={snap?.counts} program={snap?.program} sundayLabel={sundayLabel} />
      <HomeQuickActions />
      <HomeHealth loading={!snap} r2={snap?.r2} dbRatio={snap?.dbRatio} views7={snap?.views7} />
    </div>
  );
};

export default HomeScreen;
