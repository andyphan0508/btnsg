import type { IconType } from 'react-icons';
import { FiAlertTriangle, FiBell, FiFileText, FiImage } from 'react-icons/fi';
import type { PushMessageLog } from '../../../api/pushApi';
import Card from '../../../components/Card';

/** Gửi quá số này trong ngày thì nhắc nhẹ — người nhận dễ tắt thông báo nếu bị làm phiền. */
const DAILY_SOFT_LIMIT = 3;

export type PushTemplate = { icon: IconType; label: string; title: string; body: string; url: string };

/** Mẫu soạn nhanh — bấm là điền sẵn, chỉ cần sửa lại chi tiết. */
const QUICK_TEMPLATES: PushTemplate[] = [
  {
    icon: FiBell,
    label: 'Nhắc buổi nhóm',
    title: 'Nhắc lịch sinh hoạt',
    body: 'Chúa Nhật này 14:30 có buổi nhóm thờ phượng tại Lầu 2, 161 Đề Thám. Hẹn gặp bạn!',
    url: '/sinh-hoat',
  },
  {
    icon: FiFileText,
    label: 'Có bài viết mới',
    title: 'Bài viết mới từ Ban Thanh Niên',
    body: 'Vừa có bài viết mới trên trang Tin tức — mời bạn ghé đọc.',
    url: '/tin-tuc',
  },
  {
    icon: FiImage,
    label: 'Ảnh mới',
    title: 'Ảnh hoạt động mới',
    body: 'Thư viện ảnh vừa được cập nhật những khoảnh khắc mới nhất của Ban.',
    url: '/thu-vien',
  },
];

export const PushConfigWarning = () => (
  <div className="push-warn">
    Chưa cấu hình <code>VITE_PUSH_API_URL</code> (địa chỉ trang web đã đăng) hoặc chưa
    bật Supabase — bạn vẫn soạn được nhưng chưa gửi thật. Xem <code>DEPLOY.md</code> Bước 4.
  </div>
);

export const PushStatsCard = ({ count, sentToday }: { count: number | null; sentToday: number }) => (
  <Card title="Thiết bị đang theo dõi">
    <div className="push-count">
      {count === null ? '—' : count}
      <span> thiết bị</span>
    </div>
    <div className="cell-muted">
      Con số này tăng khi có người bấm “Nhận thông báo” trên trang web.
    </div>
    <div className="push-quota">
      Hôm nay đã gửi <strong>{sentToday}</strong> thông báo · Web Push{' '}
      <strong>không giới hạn</strong> số lần gửi.
      {sentToday >= DAILY_SOFT_LIMIT && (
        <div className="push-quota-warn">
          <FiAlertTriangle /> Đã gửi khá nhiều trong hôm nay — gửi dày quá dễ khiến các bạn tắt thông báo.
        </div>
      )}
    </div>
  </Card>
);

export const PushTemplatesCard = ({ onApply }: { onApply: (template: PushTemplate) => void }) => (
  <Card title="Soạn nhanh">
    <div className="push-templates">
      {QUICK_TEMPLATES.map((template) => (
        <button key={template.label} type="button" className="btn btn-outline btn-sm" onClick={() => onApply(template)}>
          <template.icon /> {template.label}
        </button>
      ))}
    </div>
  </Card>
);

export const PushPreviewCard = ({ title, body }: { title: string; body: string }) => (
  <Card title="Xem trước trên điện thoại">
    <div className="push-preview">
      <div className="push-preview-app">
        <span className="push-preview-dot" />
        Ban Thanh Niên · bây giờ
      </div>
      <div className="push-preview-title">{title || 'Tiêu đề thông báo'}</div>
      <div className="push-preview-body">{body || 'Nội dung thông báo sẽ hiện ở đây.'}</div>
    </div>
    <div className="cell-muted" style={{ marginTop: 10 }}>
      Thông báo hiện trên màn hình khoá, kể cả khi các bạn không mở trang web.
    </div>
  </Card>
);

export const PushLogCard = ({ log }: { log: PushMessageLog[] }) => (
  <Card title="Đã gửi gần đây">
    {log.length === 0 ? (
      <div className="cell-muted">Chưa gửi thông báo nào.</div>
    ) : (
      <div className="push-log">
        {log.map((item) => (
          <div className="push-log-item" key={item.id}>
            <div className="push-log-head">
              <strong>{item.title}</strong>
              <span className="badge badge-grey">{item.sentCount} thiết bị</span>
            </div>
            <div className="cell-muted">{item.body}</div>
            <div className="push-log-meta">
              {new Date(item.createdAt).toLocaleString('vi-VN')}
              {item.sentBy && ` · ${item.sentBy}`}
            </div>
          </div>
        ))}
      </div>
    )}
  </Card>
);
