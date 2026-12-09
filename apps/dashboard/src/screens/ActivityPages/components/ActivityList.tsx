import { Link } from 'react-router-dom';
import type { SiteRecord } from '@btnsg/shared';
import Card from '../../../components/Card';
import { has, str, whenOf } from '../activityModel';

export const ActivityEmpty = () => (
  <Card>
    <p className="cell-muted">
      Chưa có hoạt động nào. Thêm thẻ ở tab <Link to="/trinh-dieu-chinh/sinh-hoat">Thẻ sinh hoạt</Link> trước.
    </p>
  </Card>
);

type Props = { items: SiteRecord[]; slugs: string[]; activeIdx: number; onSelect: (slug: string) => void };

/** Cột trái: danh sách hoạt động kèm nhãn phần nào đã có nội dung. */
const ActivityList = ({ items, slugs, activeIdx, onSelect }: Props) => (
  <aside className="apg-list card">
    <div className="apg-list-items">
      {items.map((it, i) => {
        const chips = [
          has(it.detail) && 'Có giới thiệu',
          (has(it.prayerTeam) || has(it.prayerMembers) || has(it.prayerQuote)) && 'Có nan đề',
          has(it.postTag) && 'Có bài đăng',
          has(it.galleryTags) && 'Có album',
        ].filter(Boolean) as string[];
        return (
          <button key={slugs[i]} type="button" className={`apg-item${i === activeIdx ? ' active' : ''}`} onClick={() => onSelect(slugs[i])}>
            <strong>{str(it.what) || '(Chưa đặt tên)'}</strong>
            <span className="cell-muted">{whenOf(it)}</span>
            {chips.length > 0 && (
              <span className="apg-chips">
                {chips.map((c) => (
                  <span key={c} className="badge badge-brand">{c}</span>
                ))}
              </span>
            )}
          </button>
        );
      })}
    </div>
    <p className="cell-muted apg-note">
      Thêm / xoá / đổi tên hoạt động ở tab <Link to="/trinh-dieu-chinh/sinh-hoat">Thẻ sinh hoạt</Link>.
    </p>
  </aside>
);

export default ActivityList;
