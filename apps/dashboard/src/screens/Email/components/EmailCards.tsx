import { FiAlertTriangle } from 'react-icons/fi';
import type { EmailTemplate, Member } from '@btnsg/shared';
import Card from '../../../components/Card';
import Field from '../../../components/Field';

const FIELD_LABEL_OVERRIDES: Record<string, string> = {
  chu_de: 'Chủ đề',
  thoi_gian: 'Thời gian',
  dia_diem: 'Địa điểm',
  noi_dung: 'Nội dung',
  nguoi_gui: 'Người gửi',
  ten_cong_tac: 'Tên công tác',
  phu_trach: 'Phụ trách',
  ghi_chu: 'Ghi chú',
  buoi_nhom: 'Buổi nhóm',
  ngay: 'Ngày',
  gio: 'Giờ',
  phan_cong: 'Phân công',
};

export const fieldLabel = (field: string): string =>
  FIELD_LABEL_OVERRIDES[field] ?? field.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

const amberNote = { color: '#9a7415', background: 'rgba(240, 193, 75, 0.16)' };
const recipientRow = { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 8, fontSize: '0.86rem', cursor: 'pointer' };
const previewBox = { background: 'var(--surface-2)', borderRadius: 8 };

export const EmailDemoNote = () => (
  <div style={{ ...amberNote, borderRadius: 10, padding: '10px 14px', fontSize: '0.84rem', marginBottom: 16 }}>
    Chưa cấu hình <code>VITE_APPS_SCRIPT_URL</code> — email sẽ chỉ được mô phỏng, không gửi thật.
    Xem hướng dẫn triển khai Google Apps Script trong <code>DEPLOY.md</code>.
  </div>
);

type PickerProps = {
  templates: EmailTemplate[];
  selectedId: string;
  onSelect: (id: string) => void;
  onEdit: (template: EmailTemplate) => void;
  onDelete: (template: EmailTemplate) => void;
};

export const EmailTemplatePicker = ({ templates, selectedId, onSelect, onEdit, onDelete }: PickerProps) => (
  <Card title="1. Chọn template">
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {templates.map((template) => (
        <div
          key={template.id}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '10px 12px',
            borderRadius: 10,
            border: '1px solid var(--line, #e5decf)',
            cursor: 'pointer',
            ...(template.id === selectedId ? { borderColor: 'var(--brand)', background: 'var(--brand-soft)' } : {}),
          }}
          onClick={() => onSelect(template.id)}
        >
          <div>
            <div className="cell-strong">{template.name}</div>
            {template.description && <div className="cell-muted">{template.description}</div>}
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); onEdit(template); }}>
              Sửa
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); onDelete(template); }}>
              Xoá
            </button>
          </div>
        </div>
      ))}
      {templates.length === 0 && <div className="cell-muted">Chưa có template nào — bấm “+ Template mới”.</div>}
    </div>
  </Card>
);

type FieldsProps = { fields: string[]; values: Record<string, string>; onChange: (field: string, value: string) => void };

export const EmailFieldsCard = ({ fields, values, onChange }: FieldsProps) => (
  <Card title="2. Điền các trường">
    {fields.length === 0 && <div className="cell-muted">Template này không có trường cần điền.</div>}
    <div className="form-grid">
      {fields.map((field) => (
        <Field key={field} label={fieldLabel(field)} wide>
          <input className="input" value={values[field] ?? ''} placeholder={`{{${field}}}`} onChange={(e) => onChange(field, e.target.value)} />
        </Field>
      ))}
    </div>
    <div className="cell-muted" style={{ marginTop: 8 }}>
      Mẹo: dùng {'{{ten_nguoi_nhan}}'} trong template để tự điền tên từng người nhận khi gửi.
    </div>
  </Card>
);

type RecipientsProps = {
  withEmail: Member[];
  withoutEmail: Member[];
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
  onToggleAll: () => void;
};

export const EmailRecipientsCard = ({ withEmail, withoutEmail, selectedIds, onToggle, onToggleAll }: RecipientsProps) => (
  <Card title="3. Người nhận (Ban Điều Hành)">
    <label style={recipientRow}>
      <input type="checkbox" checked={selectedIds.size === withEmail.length && withEmail.length > 0} onChange={onToggleAll} />
      <span className="cell-strong">Chọn tất cả ({withEmail.length})</span>
    </label>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
      {withEmail.map((member) => (
        <label key={member.id} style={recipientRow}>
          <input type="checkbox" checked={selectedIds.has(member.id)} onChange={() => onToggle(member.id)} />
          <span>{member.name}</span>
          <span className="cell-muted">{member.boardRole ?? ''}</span>
          <span className="cell-muted" style={{ marginLeft: 'auto' }}>{member.email}</span>
        </label>
      ))}
      {withEmail.length === 0 && <div className="cell-muted">Chưa có thành viên BĐH nào có email — bổ sung email trong mục Thành viên.</div>}
    </div>
    {withoutEmail.length > 0 && (
      <div style={{ ...amberNote, marginTop: 10, fontSize: '0.78rem', borderRadius: 8, padding: '8px 10px' }}>
        <FiAlertTriangle /> {withoutEmail.length} thành viên BĐH chưa có email: {withoutEmail.map((m) => m.name).join(', ')}
      </div>
    )}
  </Card>
);

export const EmailPreviewCard = ({ subject, body, hasTemplate }: { subject: string; body: string; hasTemplate: boolean }) => (
  <Card title="Xem trước email">
    {hasTemplate ? (
      <>
        <div style={{ ...previewBox, fontWeight: 800, fontSize: '0.95rem', padding: '8px 12px', marginBottom: 10 }}>{subject}</div>
        <pre
          style={{
            ...previewBox,
            whiteSpace: 'pre-wrap',
            fontFamily: 'inherit',
            fontSize: '0.88rem',
            lineHeight: 1.6,
            color: 'var(--ink-2)',
            padding: '12px 14px',
            margin: 0,
            maxHeight: 420,
            overflowY: 'auto',
          }}
        >
          {body}
        </pre>
      </>
    ) : (
      <div className="cell-muted">Chọn một template để xem trước.</div>
    )}
  </Card>
);

export const EmailSuccess = ({ message }: { message: string | null }) =>
  message ? (
    <div style={{ background: 'var(--green-soft)', color: 'var(--green)', borderRadius: 8, padding: '10px 12px', fontSize: '0.85rem' }}>{message}</div>
  ) : null;
