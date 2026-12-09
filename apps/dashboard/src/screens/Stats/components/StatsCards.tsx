import { Link } from 'react-router-dom';
import type { StorageUsage } from '../../../lib/images';
import { num } from '../../../utils/format';
import Card from '../../../components/StatCard';
import { DB_LIMIT, SUPABASE_STORAGE_LIMIT, fmt, type AdminUsage, type Counts, type Level } from '../statsModel';
import { Gauge, LevelBadge, Quota, Stat } from './StatsWidgets';

const HEALTH_TEXT: Record<Level, [string, string]> = {
  ok: ['Mọi hạn mức đều an toàn', 'Không có khoản nào gần mức tính phí.'],
  warn: ['Có hạn mức sắp đầy', 'Nên dọn bớt ảnh cũ trước khi chạm mốc 95%.'],
  stop: ['Kho ảnh đã tạm ngừng nhận ảnh mới', 'Dọn ảnh không còn dùng bên dưới để mở lại tải lên.'],
};

export const StatsHealthBanner = ({ overall, counts: c, showCleanup }: { overall: Level; counts: Counts | undefined; showCleanup: boolean }) => {
  const drafts = c ? c.news_draft + c.devotion_draft : 0;
  return (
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
          <b>{HEALTH_TEXT[overall][0]}</b>
          <span>{HEALTH_TEXT[overall][1]}</span>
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
        {showCleanup && (
          <a href="#don-kho" className="stx-chip">
            Quét ảnh thừa
          </a>
        )}
      </div>
    </div>
  );
};

export const R2Card = ({ r2, level }: { r2: StorageUsage | null; level: Level | null }) => (
  <Card title="Kho ảnh Cloudflare R2" className="stx-span-4" aside={level && <LevelBadge level={level} />}>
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
            <dd>{fmt(r2.blockBytes)} (95%)</dd>
          </dl>
        </div>
        <p className="cell-muted">Vạch đỏ là mốc 95%: tới đó kho ngừng nhận ảnh, nên không bao giờ tính tiền vào thẻ.</p>
      </>
    ) : (
      <p className="cell-muted">Không đọc được số liệu từ kho ảnh.</p>
    )}
  </Card>
);

type SupabaseProps = { admin: AdminUsage | null; level: Level | null; storageTotal: number; needsMigration: boolean; wide: boolean };

export const SupabaseCard = ({ admin, level, storageTotal, needsMigration, wide }: SupabaseProps) => {
  const oldCopies = admin?.storage.moments?.objects ?? 0;
  return (
    <Card title="Supabase · gói Free" className={wide ? 'stx-span-6' : 'stx-span-2'} aside={level && level !== 'ok' && <LevelBadge level={level} />}>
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
  );
};

export const ContentCard = ({ counts: c }: { counts: Counts }) => (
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
);

export const InboxCard = ({ counts: c }: { counts: Counts }) => (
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
);
