import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { IconType } from 'react-icons';
import { FiBookOpen, FiCheck, FiFeather, FiFileText, FiImage, FiMusic, FiSend, FiVideo, FiX } from 'react-icons/fi';
import type { Program } from '@btnsg/shared';
import { programApi } from '../../api/resourceApi';
import { useAuth } from '../../auth/AuthContext';
import { fetchStorageUsage, type StorageUsage } from '../../lib/images';
import { supabase } from '../../lib/supabase';

type Counts = { contact_unread: number; news_draft: number; devotion_draft: number };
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

const ACTIONS: { label: string; to: string; icon: IconType; compose?: boolean }[] = [
  { label: 'Viết tin tức', to: '/dang-bai', icon: FiFileText, compose: true },
  { label: 'Đăng ảnh', to: '/khoanh-khac', icon: FiImage, compose: true },
  { label: 'Thêm bài giảng', to: '/so-ghi-chep', icon: FiBookOpen, compose: true },
  { label: 'Bài tĩnh nguyện', to: '/tinh-nguyen-bai', icon: FiFeather, compose: true },
  { label: 'Đăng video', to: '/video', icon: FiVideo, compose: true },
  { label: 'Gửi thông báo', to: '/thong-bao-day', icon: FiSend },
];

const pct = (ratio: number) =>
  `${(ratio * 100).toLocaleString('vi-VN', { maximumFractionDigits: ratio < 0.1 ? 1 : 0 })}%`;
const health = (ratio: number) => (ratio >= 0.95 ? 'đầy' : ratio >= 0.8 ? 'sắp đầy' : 'ổn');

const Todo = ({ to, n, children, hot }: { to: string; n: ReactNode; children: ReactNode; hot?: boolean }) => (
  <Link to={to} className={`home-todo${hot ? ' is-hot' : ''}`}>
    <b>{n}</b>
    <span>{children}</span>
  </Link>
);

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

  const c = snap?.counts;
  const drafts = c ? c.news_draft + c.devotion_draft : 0;
  const sundayLabel = `CN ${pad(sunday.getDate())}/${pad(sunday.getMonth() + 1)}`;
  const program = snap?.program;
  const name = isDemo ? undefined : profile?.fullName?.trim();

  return (
    <div className="home">
      <div className="page-head">
        <div>
          <h2>{name ? `Chào ${name}` : 'Bắt đầu'}</h2>
          <p className="page-sub">Việc đang chờ và các nút đăng nhanh. Mọi mục khác nằm trong menu.</p>
        </div>
      </div>

      {welcome && (
        <div className="home-welcome" role="note">
          <div>
            <b>Lần đầu dùng dashboard?</b>
            <ol>
              <li>
                Sau mỗi buổi nhóm: bấm <b>Đăng ảnh</b> hoặc <b>Viết tin tức</b> bên dưới.
              </li>
              <li>
                Muốn sửa chữ hay ảnh trên website: vào nhóm <b>Sửa trang web</b> ở menu, chọn đúng tên trang.
              </li>
              <li>
                Mỗi màn hình sửa đều có nút <b>Xem trên web</b> để kiểm tra lại sau khi lưu.
              </li>
            </ol>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={hideWelcome}>
            <FiX /> Đã hiểu, ẩn đi
          </button>
        </div>
      )}

      <section className="home-block">
        <h3 className="home-h">Việc đang chờ</h3>
        <div className="home-todos">
          <Todo to="/lien-he" n={c ? c.contact_unread : '–'} hot={!!c && c.contact_unread > 0}>
            {c && c.contact_unread === 0 ? 'Không có tin nhắn mới' : 'tin nhắn chưa trả lời'}
          </Todo>
          <Todo to={c && c.news_draft === 0 && c.devotion_draft > 0 ? '/tinh-nguyen-bai' : '/dang-bai'} n={c ? drafts : '–'}>
            {c && drafts === 0 ? 'Không có bài nháp' : 'bài nháp chưa đăng'}
          </Todo>
          {program === undefined ? (
            <Todo to="/chuong-trinh" n={sundayLabel}>
              Chương trình tuần
            </Todo>
          ) : program === null ? (
            <Todo to="/chuong-trinh/moi" n={sundayLabel} hot>
              chưa có chương trình · bấm để soạn
            </Todo>
          ) : (
            <Todo to={`/chuong-trinh/${program.id}`} n={sundayLabel} hot={!program.published}>
              {program.published ? (
                <>
                  <FiCheck aria-hidden="true" /> chương trình đã công bố
                </>
              ) : (
                'chương trình còn là bản nháp'
              )}
            </Todo>
          )}
        </div>
      </section>

      <section className="home-block">
        <h3 className="home-h">Đăng nhanh</h3>
        <div className="home-actions">
          {ACTIONS.map((a, i) => (
            <Link
              key={a.to}
              to={a.to}
              state={a.compose ? { compose: true } : undefined}
              className={`home-action${i === 0 ? ' is-primary' : ''}`}
            >
              <a.icon aria-hidden="true" />
              {a.label}
            </Link>
          ))}
          <Link to="/chuong-trinh/moi" className="home-action">
            <FiMusic aria-hidden="true" />
            Soạn chương trình
          </Link>
        </div>
      </section>

      <Link to="/tong-quan" className="home-health">
        {snap?.r2 && (
          <span>
            Kho ảnh <b>{pct(snap.r2.bytes / snap.r2.limitBytes)} · {health(snap.r2.bytes / snap.r2.limitBytes)}</b>
          </span>
        )}
        {snap?.dbRatio != null && (
          <span>
            Dữ liệu <b>{pct(snap.dbRatio)} · {health(snap.dbRatio)}</b>
          </span>
        )}
        {snap?.views7 != null && (
          <span>
            7 ngày qua <b>{snap.views7.toLocaleString('vi-VN')} lượt xem</b>
          </span>
        )}
        {!snap && <span>Đang đọc số liệu…</span>}
        <em>Xem chi tiết →</em>
      </Link>
    </div>
  );
};

export default HomeScreen;
