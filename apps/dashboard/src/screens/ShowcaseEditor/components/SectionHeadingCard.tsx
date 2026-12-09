import type { SiteRecord } from '@btnsg/shared';
import Card from '../../../components/Card';
import Field from '../../../components/Field';
import type { ShowcaseItemMode } from './CardEditModal';

export type SectionKey = 'home' | 'ministryPage';

type SectionHeadingCardProps = {
  tab: ShowcaseItemMode;
  home: SiteRecord;
  ministryPage: SiteRecord;
  /** Màn hình Mục vụ: thêm tiêu đề + mô tả đầu trang /muc-vu. */
  withMinistryPage: boolean;
  onField: (section: SectionKey, name: string, value: string) => void;
};

/** Tiêu đề & mô tả dẫn của khối trên trang chủ (và đầu trang /muc-vu). */
const SectionHeadingCard = ({ tab, home, ministryPage, withMinistryPage, onField }: SectionHeadingCardProps) => {
  const ministry = tab === 'ministry';
  const input = (section: SectionKey, record: SiteRecord, name: string) => (
    <input className="input" value={String(record[name] ?? '')} onChange={(e) => onField(section, name, e.target.value)} />
  );
  return (
    <Card title={ministry ? 'Tiêu đề & Mô tả Mục vụ (Trang chủ + Đầu trang /muc-vu)' : 'Tiêu đề khối Nhịp sinh hoạt (Trang chủ)'}>
      <div className="form-grid">
        <Field label="Tiêu đề khối (*chữ* để nhấn màu cam đất nghiêng)" style={{ margin: 0 }}>
          {input('home', home, ministry ? 'ministriesTitle' : 'scheduleTitle')}
        </Field>
        <Field label="Mô tả dẫn" style={{ margin: 0 }}>
          {input('home', home, ministry ? 'ministriesLead' : 'scheduleLead')}
        </Field>
        {withMinistryPage && (
          <>
            <Field label="Tiêu đề lớn trang /muc-vu" style={{ margin: 0 }}>
              {input('ministryPage', ministryPage, 'pageTitle')}
            </Field>
            <Field label="Mô tả trang /muc-vu" style={{ margin: 0 }}>
              {input('ministryPage', ministryPage, 'pageLead')}
            </Field>
          </>
        )}
      </div>
    </Card>
  );
};

export default SectionHeadingCard;
