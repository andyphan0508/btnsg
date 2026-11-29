import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchStorageUsage, usesR2, type StorageUsage } from '../../lib/images';
import { supabase } from '../../lib/supabase';
import LoadingState from '../../ui/LoadingState';
import OrphanCleanup from './components/OrphanCleanup';

type Counts = Record<
  | 'news_published' | 'news_draft' | 'devotion_published' | 'devotion_draft' | 'sermons' | 'moments'
  | 'push_subscribers' | 'push_sent' | 'contact_threads' | 'contact_unread' | 'contact_open' | 'contact_messages' | 'contact_replies',
  number
>;
type AdminUsage = { db_bytes: number; storage: Record<string, { bytes: number; objects: number }>; counts: Counts };

const MB = 1024 * 1024;
const GB = 1024 * MB;
const DB_LIMIT = 500 * MB;
const SUPABASE_STORAGE_LIMIT = GB;

const fmt = (bytes: number) => (bytes >= GB ? `${(bytes / GB).toFixed(2)} GB` : `${(bytes / MB).toFixed(1)} MB`);
const num = (n: number) => n.toLocaleString('vi-VN');

type Status = { label: string; badge: string };
const statusOf = (usage: StorageUsage): Status => {
  if (usage.bytes >= usage.blockBytes || usage.writes >= usage.writeBlock) return { label: 'Đã chặn tải lên', badge: 'badge-red' };
  if (usage.bytes >= usage.warnBytes || usage.writes >= usage.writeLimit * 0.8) return { label: 'Sắp đầy', badge: 'badge-amber' };
  return { label: 'Bình thường', badge: 'badge-green' };
};

const Meter = ({ used, limit }: { used: number; limit: number }) => (
  <progress max={100} value={Math.min(100, (used / limit) * 100)} style={{ width: '100%', height: 10 }} />
);

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="stats-row">
    <span className="cell-muted">{label}</span>
    <b>{value}</b>
  </div>
);

const Tile = ({ value, label, hint, to }: { value: number; label: string; hint?: string; to?: string }) => {
  const body = (
    <>
      <div className="stat-tile-value">{num(value)}</div>
      <div className="stat-tile-label">{label}</div>
      {hint && <div className="stat-tile-hint">{hint}</div>}
    </>
  );
  return to ? (
    <Link to={to} className="card stat-tile card-hover">
      {body}
    </Link>
  ) : (
    <div className="card stat-tile">{body}</div>
  );
};

const StatsScreen = () => {
  const [r2, setR2] = useState<StorageUsage | null>(null);
  const [admin, setAdmin] = useState<AdminUsage | null>(null);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setR2(await fetchStorageUsage());
    if (supabase) {
      const { data, error: rpcError, status } = await supabase.rpc('admin_usage');
      if (rpcError) {
        const missing = rpcError.code === 'PGRST202' || status === 404;
        setNeedsMigration(missing);
        setAdmin(null);
        if (!missing) setError(rpcError.message);
      } else {
        setNeedsMigration(false);
        setAdmin(data as AdminUsage);
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const c = admin?.counts;
  const storageTotal = admin ? Object.values(admin.storage).reduce((sum, b) => sum + b.bytes, 0) : 0;

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Tổng quan</h2>
          <div className="page-sub">Dung lượng, số bài và tương tác của website.</div>
        </div>
        <button type="button" className="btn btn-outline" onClick={load} disabled={loading}>
          {loading ? 'Đang tải…' : 'Làm mới'}
        </button>
      </div>

      {loading && !r2 && !admin && <LoadingState />}
      {error && <div className="form-error">{error}</div>}

      <div className="stats-grid">
        {usesR2 && (
          <div className="card">
            <div className="card-title">Kho ảnh Cloudflare R2</div>
            {r2 ? (
              <>
                <span className={`badge ${statusOf(r2).badge}`}>{statusOf(r2).label}</span>
                <Meter used={r2.bytes} limit={r2.limitBytes} />
                <Row label="Đã dùng" value={`${fmt(r2.bytes)} / ${fmt(r2.limitBytes)}`} />
                <Row label="Còn trống" value={fmt(Math.max(0, r2.limitBytes - r2.bytes))} />
                <Row label="Số file" value={num(r2.objects)} />
                <Row label="Lượt ghi tháng này" value={`${num(r2.writes)} / ${num(r2.writeLimit)}`} />
                {r2.measuredAt && <Row label="Đếm lại lúc" value={new Date(r2.measuredAt).toLocaleString('vi-VN')} />}
                <p className="cell-muted">
                  Tải lên tự dừng ở 95% để không bao giờ vượt gói miễn phí (không tính tiền vào thẻ).
                </p>
              </>
            ) : (
              <p className="cell-muted">Không đọc được số liệu từ kho ảnh.</p>
            )}
          </div>
        )}

        <div className="card">
          <div className="card-title">Supabase (gói Free)</div>
          {admin ? (
            <>
              <Row label="Cơ sở dữ liệu" value={`${fmt(admin.db_bytes)} / ${fmt(DB_LIMIT)}`} />
              <Meter used={admin.db_bytes} limit={DB_LIMIT} />
              <Row label="Storage" value={`${fmt(storageTotal)} / ${fmt(SUPABASE_STORAGE_LIMIT)}`} />
              <Meter used={storageTotal} limit={SUPABASE_STORAGE_LIMIT} />
              {Object.entries(admin.storage).map(([bucket, b]) => (
                <Row key={bucket} label={`· ${bucket}`} value={`${fmt(b.bytes)} (${num(b.objects)} file)`} />
              ))}
              <p className="cell-muted">
                Bucket <code>moments</code> có thể còn bản ảnh cũ từ trước khi chuyển sang R2; ảnh đang dùng nằm ở R2.
              </p>
            </>
          ) : needsMigration ? (
            <p className="cell-muted">Chạy migration 0013 trong Supabase SQL Editor để xem số liệu Supabase.</p>
          ) : (
            <p className="cell-muted">Không đọc được số liệu Supabase.</p>
          )}
        </div>

        <div className="card">
          <div className="card-title">Chưa đo được tại đây</div>
          <p className="cell-muted">
            Băng thông (egress) và số request cần API token quản trị nên dashboard không đọc được — xem trực tiếp:
          </p>
          <p>
            <a href="https://supabase.com/dashboard/project/_/usage" target="_blank" rel="noopener noreferrer">Supabase · Usage</a>
            <br />
            <a href="https://dash.cloudflare.com/?to=/:account/r2/overview" target="_blank" rel="noopener noreferrer">Cloudflare · R2 Overview</a>
          </p>
        </div>
      </div>

      {c && (
        <>
          <h3 className="stats-h">Nội dung</h3>
          <div className="stats-grid stats-tiles">
            <Tile value={c.news_published} label="Tin tức đã đăng" hint={`${num(c.news_draft)} nháp`} to="/dang-bai" />
            <Tile value={c.devotion_published} label="Tĩnh nguyện đã đăng" hint={`${num(c.devotion_draft)} nháp`} to="/tinh-nguyen-bai" />
            <Tile value={c.sermons} label="Bài giảng" to="/so-ghi-chep" />
            <Tile value={c.moments} label="Khoảnh khắc" to="/khoanh-khac" />
            <Tile value={c.push_subscribers} label="Người nhận thông báo đẩy" />
            <Tile value={c.push_sent} label="Thông báo đã gửi" to="/thong-bao-day" />
          </div>
          <h3 className="stats-h">Tương tác</h3>
          <div className="stats-grid stats-tiles">
            <Tile value={c.contact_messages} label="Tin nhắn liên hệ (khách gửi)" hint={`${num(c.contact_threads)} cuộc trò chuyện`} to="/lien-he" />
            <Tile value={c.contact_unread} label="Cuộc chưa đọc" hint={`${num(c.contact_open)} chưa xong`} to="/lien-he" />
            <Tile value={c.contact_replies} label="Câu trả lời đã gửi" />
          </div>
        </>
      )}

      {usesR2 && <OrphanCleanup onDeleted={load} />}
    </>
  );
};

export default StatsScreen;
