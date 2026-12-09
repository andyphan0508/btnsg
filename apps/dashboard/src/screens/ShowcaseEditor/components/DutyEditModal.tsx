import { SITE_ICON_OPTIONS, type SiteRecord } from '@btnsg/shared';
import Modal from '../../../components/Modal';
import Field from '../../../components/Field';

export type DutyDraft = { index: number | null; item: SiteRecord };

type DutyEditModalProps = {
  draft: DutyDraft | null;
  onChange: (draft: DutyDraft) => void;
  onApply: () => void;
  onClose: () => void;
};

/** Thêm / sửa 1 mục Cơ sở & dịch vụ (tên, biểu tượng, mô tả). */
const DutyEditModal = ({ draft, onChange, onApply, onClose }: DutyEditModalProps) => {
  const set = (name: string, value: string) => draft && onChange({ ...draft, item: { ...draft.item, [name]: value } });
  return (
    <Modal
      size="sm"
      isOpen={draft !== null}
      title={draft?.index === null ? 'Thêm cơ sở / dịch vụ' : 'Chỉnh sửa cơ sở / dịch vụ'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Hủy
          </button>
          <button type="button" className="btn btn-primary" onClick={onApply}>
            Áp dụng
          </button>
        </>
      }
    >
      {draft && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Field label="Tên cơ sở / dịch vụ *" style={{ margin: 0 }}>
            <input className="input" value={String(draft.item.title ?? '')} onChange={(e) => set('title', e.target.value)} />
          </Field>
          <Field label="Biểu tượng" style={{ margin: 0 }}>
            <select className="select" value={String(draft.item.icon ?? 'home')} onChange={(e) => set('icon', e.target.value)}>
              {SITE_ICON_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Mô tả" style={{ margin: 0 }}>
            <textarea className="textarea" rows={3} value={String(draft.item.desc ?? '')} onChange={(e) => set('desc', e.target.value)} />
          </Field>
        </div>
      )}
    </Modal>
  );
};

export default DutyEditModal;
