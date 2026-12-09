import { FiBell, FiCheckCircle } from 'react-icons/fi';
import { SITE_LINK_OPTIONS } from '@btnsg/shared';
import type { PushSendResult } from '../../../api/pushApi';
import Card from '../../../components/Card';
import Field from '../../../components/Field';
import FormError from '../../../components/FormError';

const MAX_TITLE = 60;
const MAX_BODY = 160;

export type PushDraft = { title: string; body: string; url: string };

type Props = {
  draft: PushDraft;
  error: string | null;
  result: PushSendResult | null;
  sending: boolean;
  subscriberCount: number | null;
  onChange: (patch: Partial<PushDraft>) => void;
  onSend: () => void;
};

const PushComposeCard = ({ draft: { title, body, url }, error, result, sending, subscriberCount, onChange, onSend }: Props) => (
  <Card title="Nội dung thông báo">
    <div className="form-grid">
      <Field label={<>Tiêu đề * <span className="cell-muted">({title.length}/{MAX_TITLE})</span></>} wide>
        <input
          className="input"
          maxLength={MAX_TITLE}
          placeholder="VD: Nhắc lịch sinh hoạt"
          value={title}
          onChange={(e) => onChange({ title: e.target.value })}
        />
      </Field>
      <Field label={<>Nội dung * <span className="cell-muted">({body.length}/{MAX_BODY})</span></>} wide>
        <textarea
          className="textarea"
          maxLength={MAX_BODY}
          placeholder="Nội dung ngắn gọn hiện trên màn hình khoá của các bạn."
          value={body}
          onChange={(e) => onChange({ body: e.target.value })}
        />
      </Field>
      <Field label="Bấm vào thông báo sẽ mở trang" wide>
        <select className="select" value={url} onChange={(e) => onChange({ url: e.target.value })}>
          <option value="/">Trang chủ</option>
          {SITE_LINK_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label.replace(/ \(.*\)$/, '')}
            </option>
          ))}
        </select>
      </Field>
    </div>

    <FormError message={error} />
    {result && (
      <div className="push-success">
        <FiCheckCircle /> Đã gửi tới <strong>{result.sent}</strong>/{result.total} thiết bị
        {result.failed > 0 && ` · ${result.failed} không nhận được`}
        {result.removed ? ` · đã dọn ${result.removed} thiết bị hết hạn` : ''}
        {result.note && ` — ${result.note}`}
      </div>
    )}

    <button
      className="btn btn-primary"
      style={{ width: '100%', marginTop: 12 }}
      disabled={sending || !title.trim() || !body.trim()}
      onClick={onSend}
    >
      {sending ? 'Đang gửi…' : <><FiBell /> Gửi tới {subscriberCount ?? 'tất cả'} thiết bị</>}
    </button>
  </Card>
);

export default PushComposeCard;
