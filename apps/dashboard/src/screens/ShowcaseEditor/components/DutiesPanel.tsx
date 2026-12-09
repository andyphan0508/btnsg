import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import type { SiteRecord } from '@btnsg/shared';
import Card from '../../../components/Card';
import Field from '../../../components/Field';

type DutiesPanelProps = {
  ministryPage: SiteRecord;
  duties: SiteRecord[];
  onField: (name: string, value: unknown) => void;
  onEdit: (index: number) => void;
  onDelete: (index: number) => void;
};

/** Trang Mục vụ: danh sách Cơ sở & dịch vụ + các ban ngành đồng hành. */
const DutiesPanel = ({ ministryPage, duties, onField, onEdit, onDelete }: DutiesPanelProps) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
    <Card title="Quản lý Cơ sở & Dịch vụ">
      <Field label="Tiêu đề khối (*chữ* để nhấn màu)" style={{ marginBottom: 14 }}>
        <input className="input" value={String(ministryPage.dutiesTitle ?? '')} onChange={(e) => onField('dutiesTitle', e.target.value)} />
      </Field>
      <div className="duties-editor-list">
        {duties.map((d, i) => (
          <div key={i} className="duty-editor-row">
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong>{String(d.title || '(Chưa có tên)')}</strong>
              <p className="cell-muted" style={{ margin: '4px 0 0', fontSize: '0.84rem' }}>
                {String(d.desc || '')}
              </p>
            </div>
            <div className="cell-actions">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => onEdit(i)}>
                <FiEdit2 /> Sửa
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onDelete(i)}>
                <FiTrash2 />
              </button>
            </div>
          </div>
        ))}
      </div>
    </Card>

    <Card title="Các ban ngành đồng hành trong Hội Thánh">
      <div className="form-grid">
        <Field label="Tiêu đề khối" style={{ margin: 0 }}>
          <input className="input" value={String(ministryPage.partnersTitle ?? '')} onChange={(e) => onField('partnersTitle', e.target.value)} />
        </Field>
        <Field label="Danh sách ban ngành (mỗi dòng một ban)" style={{ margin: 0 }}>
          <textarea
            className="textarea"
            rows={5}
            value={Array.isArray(ministryPage.partners) ? (ministryPage.partners as string[]).join('\n') : ''}
            onChange={(e) => onField('partners', e.target.value.split('\n').map((s) => s.trim()).filter(Boolean))}
          />
        </Field>
      </div>
    </Card>
  </div>
);

export default DutiesPanel;
