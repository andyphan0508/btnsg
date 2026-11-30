import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { fetchStorageUsage, usesR2, type StorageUsage } from '../../lib/images';
import { supabase } from '../../lib/supabase';
import SubNav, { STATS_SUBNAV } from '../../ui/SubNav';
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
/** Cùng ngưỡng với Worker R2: cảnh báo 80%, dừng tải lên 95%. Supabase dùng chung mốc để dễ đọc. */
const WARN = 0.8;
const STOP = 0.95;

const fmt = (bytes: number) =>
  bytes >= GB ? `${(bytes / GB).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} GB` : `${(bytes / MB).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} MB`;
const num = (n: number) => n.toLocaleString('vi-VN');
const pct = (ratio: number) =>
  `${(ratio * 100).toLocaleString('vi-VN', { maximumFractionDigits: ratio < 0.1 ? 1 : 0 })}%`;

type Level = 'ok' | 'warn' | 'stop';
const levelOf = (ratio: number): Level => (ratio >= STOP ? 'stop' : ratio >= WARN ? 'warn' : 'ok');
const worst = (levels: Level[]): Level => (levels.includes('stop') ? 'stop' : levels.includes('warn') ? 'warn' : 'ok');
const BADGE: Record<Level, { label: string; className: string }> = {
  ok: { label: 'Bình thường', className: 'badge-green' },
  warn: { label: 'Sắp đầy', className: 'badge-amber' },
  stop: { label: 'Đã chặn tải lên', className: 'badge-red' },
};

/** Vòng đo dung lượng R2: vùng xanh / vàng (80%) / đỏ (95%), vạch đỏ ở mốc dừng. */
const Gauge = ({ ratio, caption }: { ratio: number; caption: string }) => {
  const shown = Math.min(100, Math.max(ratio * 100, 1.2)); // luôn thấy một vệt dù mới dùng 0,1%
  const ring = { cx: 80, cy: 80, r: 64, fill: 'none', pathLength: 100, transform: 'rotate(-90 80 80)' };
  return (
    <svg className="stx-gauge" viewBox="0 0 160 160" role="img" aria-label={`Đã dùng ${pct(ratio)}, ${caption}; tải lên tự dừng ở 95%`}>
      <circle {...ring} className="stx-zone-ok" strokeWidth={14} />
      <circle {...ring} className="stx-zone-warn" strokeWidth={14} strokeDasharray="15 85" strokeDashoffset={-80} />
      <circle {...ring} className="stx-zone-stop" strokeWidth={14} strokeDasharray="5 95" strokeDashoffset={-95} />
      <circle {...ring} className="stx-gauge-fill" strokeWidth={6} strokeDasharray={`${shown} ${100 - shown}`} strokeLinecap="round" />
      <line x1="80" y1="9" x2="80" y2="25" className="stx-gauge-stop" strokeWidth={2.5} transform="rotate(342 80 80)" />
      <text x="80" y="78" textAnchor="middle" className="stx-gauge-value">{pct(ratio)}</text>
      <text x="80" y="98" textAnchor="middle" className="stx-gauge-caption">{caption}</text>
    </svg>
  );
};

/** Thanh hạn mức có vùng ngưỡng (bullet chart): mốc dừng luôn nhìn thấy kể cả khi mới dùng rất ít. */
const Quota = ({ label, used, limit }: { label: string; used: number; limit: number }) => {
  const ratio = used / limit;
  return (
    <div className="stx-quota">
      <div className="stx-quota-top">
        <span>{label}</span>
        <b>
          {fmt(used)} / {fmt(limit)}
        </b>
      </div>
      <div className="stx-bullet" role="img" aria-label={`${label}: ${pct(ratio)} của ${fmt(limit)}`}>
        <span className="stx-bullet-fill" style={{ width: `${Math.min(100, ratio * 100)}%` }} />
        <span className="stx-bullet-stop" />
      </div>
    </div>
  );
};

const Stat = ({ value, label, hint, to }: { value: number; label: string; hint?: string; to?: string }) => {
  const body = (
    <>
      <strong>{num(value)}</strong>
      <span>{label}</span>
      {hint && <em>{hint}</em>}
    </>
  );
  return to ? (
    <Link to={to} className="stx-stat">
      {body}
    </Link>
  ) : (
    <div className="stx-stat">{body}</div>
  );
};

const Card = ({ title, aside, className = '', children }: { title: string; aside?: ReactNode; className?: string; children: ReactNode }) => (
  <section className={`card stx-card ${className}`}>
    <h3 className="stx-card-title">
      {title} {aside}
    </h3>
    {children}
  </section>
);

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
  const oldCopies = admin?.storage.moments?.objects ?? 0;

  const r2Level: Level | null = r2
    ? r2.bytes >= r2.blockBytes || r2.writes >= r2.writeBlock
      ? 'stop'
      : levelOf(Math.max(r2.bytes / r2.limitBytes, r2.writes / r2.writeLimit))
    : null;
  const supabaseLevel: Level | null = admin
    ? worst([levelOf(admin.db_bytes / DB_LIMIT), levelOf(storageTotal / SUPABASE_STORAGE_LIMIT)])
    : null;
  const overall = worst([r2Level, supabaseLevel].filter((l): l is Level => l !== null));
  const drafts = c ? c.news_draft + c.devotion_draft : 0;

  const healthText: Record<Level, [string, string]> = {
    ok: ['Mọi hạn mức đều an toàn', 'Không có khoản nào gần mức tính phí.'],
    warn: ['Có hạn mức sắp đầy', 'Nên dọn bớt ảnh cũ trước khi chạm mốc 95%.'],
    stop: ['Kho ảnh đã tạm ngừng nhận ảnh mới', 'Dọn ảnh không còn dùng bên dưới để mở lại tải lên.'],
  };

  return (
    <div className="stx">
      <div className="page-head">
        <div>
          <h2>Dung lượng & dọn kho</h2>
          <div className="page-sub">
            {r2?.measuredAt ? `Kho ảnh đếm lại lúc ${new Date(r2.measuredAt).toLocaleString('vi-VN')}` : 'Dung lượng đã dùng, số bài và tin nhắn của website.'}
          </div>
        </div>
        <button type="button" className="btn btn-outline" onClick={load} disabled={loading}>
          {loading ? 'Đang tải…' : 'Làm mới'}
        </button>
      </div>

      <SubNav items={STATS_SUBNAV} />

      {loading && !r2 && !admin && <LoadingState />}
      {error && <div className="form-error">{error}</div>}

      {(r2 || admin) && (
        <div className={`stx-health is-${overall}`} role={overall === 'ok' ? undefined : 'alert'}>
          <div className="stx-health-msg">
            <span className="stx-health-dot" aria-hidden="true">
              {overall === 'ok' ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M20 6 9 17l-5-5" /></svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M12 8v5M12 17h.01" /></svg>
              )}
            </span>
            <div>
              <b>{healthText[overall][0]}</b>
              <span>{healthText[overall][1]}</span>
            </div>
          </div>
          <div className="stx-todo">
            {c && (
              <Link to="/lien-he" className={`stx-chip${c.contact_unread > 0 ? ' is-hot' : ''}`}>
                <b>{num(c.contact_unread)}</b> tin nhắn chưa đọc
              </Link>
            )}
            {drafts > 0 && (
              <Link to={c && c.news_draft > 0 ? '/dang-bai' : '/tinh-nguyen-bai'} className="stx-chip">
                <b>{num(drafts)}</b> bài nháp
              </Link>
            )}
            <Link to="/truy-cap" className="stx-chip">
              Xem thống kê truy cập
            </Link>
            {usesR2 && (
              <a href="#don-kho" className="stx-chip">
                Quét ảnh thừa
              </a>
            )}
          </div>
        </div>
      )}

      <div className="stx-bento">
        {usesR2 && (
          <Card
            title="Kho ảnh Cloudflare R2"
            className="stx-span-4"
            aside={r2Level && <span className={`badge ${BADGE[r2Level].className}`}>{BADGE[r2Level].label}</span>}
          >
            {r2 ? (
              <>
                <div className="stx-gauge-row">
                  <Gauge ratio={r2.bytes / r2.limitBytes} caption={`${fmt(r2.bytes)} / ${fmt(r2.limitBytes)}`} />
                  <dl className="stx-kv">
                    <dt>Còn trống</dt>
                    <dd>{fmt(Math.max(0, r2.limitBytes - r2.bytes))}</dd>
                    <dt>Số file</dt>
                    <dd>{num(r2.objects)}</dd>
                    <dt>Lượt ghi tháng này</dt>
                    <dd>
                      {num(r2.writes)} / {num(r2.writeLimit)}
                    </dd>
                    <dt>Tự dừng tải lên ở</dt>
                    <dd>
                      {fmt(r2.blockBytes)} (95%)
                    </dd>
                  </dl>
                </div>
                <p className="cell-muted">Vạch đỏ là mốc 95%: tới đó kho ngừng nhận ảnh, nên không bao giờ tính tiền vào thẻ.</p>
              </>
            ) : (
              <p className="cell-muted">Không đọc được số liệu từ kho ảnh.</p>
            )}
          </Card>
        )}

        <Card
          title="Supabase · gói Free"
          className={usesR2 ? 'stx-span-2' : 'stx-span-6'}
          aside={supabaseLevel && supabaseLevel !== 'ok' && <span className={`badge ${BADGE[supabaseLevel].className}`}>{BADGE[supabaseLevel].label}</span>}
        >
          {admin ? (
            <>
              <Quota label="Cơ sở dữ liệu" used={admin.db_bytes} limit={DB_LIMIT} />
              <Quota label="Storage" used={storageTotal} limit={SUPABASE_STORAGE_LIMIT} />
              {oldCopies > 0 && <p className="cell-muted">Storage còn {num(oldCopies)} ảnh cũ từ trước khi chuyển sang R2.</p>}
            </>
          ) : needsMigration ? (
            <p className="cell-muted">Chạy migration 0013 trong Supabase SQL Editor để xem số liệu Supabase.</p>
          ) : (
            <p className="cell-muted">Không đọc được số liệu Supabase.</p>
          )}
        </Card>

        {c && (
          <>
            <Card title="Nội dung trên web" className="stx-span-4">
              <div className="stx-stats">
                <Stat value={c.news_published} label="Tin tức" hint={c.news_draft > 0 ? `${num(c.news_draft)} nháp` : undefined} to="/dang-bai" />
                <Stat value={c.devotion_published} label="Tĩnh nguyện" hint={c.devotion_draft > 0 ? `${num(c.devotion_draft)} nháp` : undefined} to="/tinh-nguyen-bai" />
                <Stat value={c.sermons} label="Bài giảng" to="/so-ghi-chep" />
                <Stat value={c.moments} label="Ảnh" to="/khoanh-khac" />
                <Stat value={c.push_subscribers} label="Máy nhận thông báo" />
                <Stat value={c.push_sent} label="Thông báo đã gửi" to="/thong-bao-day" />
              </div>
            </Card>

            <Card title="Liên hệ" className={`stx-span-2${c.contact_unread > 0 ? ' stx-hot' : ''}`}>
              {c.contact_threads === 0 ? (
                <div className="stx-inbox">
                  <span className="stx-big">0</span>
                  <span className="cell-muted">Chưa có tin nhắn nào. Khi khách nhắn qua nút “Kết nối” trên web, cuộc trò chuyện hiện ở đây.</span>
                </div>
              ) : (
                <div className="stx-inbox">
                  <span className="stx-big">{num(c.contact_unread)}</span>
                  <span className="cell-muted">
                    cuộc chưa đọc · {num(c.contact_open)} chưa xong · {num(c.contact_messages)} tin khách gửi · {num(c.contact_replies)} câu trả lời
                  </span>
                </div>
              )}
              <Link to="/lien-he" className={`btn ${c.contact_unread > 0 ? 'btn-primary' : 'btn-outline'} btn-sm stx-inbox-btn`}>
                Mở hộp thư
              </Link>
            </Card>
          </>
        )}

        {usesR2 && (
          <div className="stx-span-6" id="don-kho">
            <OrphanCleanup onDeleted={load} />
          </div>
        )}
      </div>

      <p className="cell-muted stx-foot">
        Băng thông và số lượt truy cập không đọc được từ đây — xem ở{' '}
        <a href="https://supabase.com/dashboard/project/_/usage" target="_blank" rel="noopener noreferrer">
          Supabase · Usage
        </a>{' '}
        và{' '}
        <a href="https://dash.cloudflare.com/?to=/:account/r2/overview" target="_blank" rel="noopener noreferrer">
          Cloudflare · R2
        </a>
        .
      </p>
    </div>
  );
};

export default StatsScreen;
