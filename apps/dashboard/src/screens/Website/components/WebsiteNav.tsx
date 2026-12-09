import type { MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { SITE_PAGES } from '@btnsg/shared';
import type { EditLang } from './SectionEditor';

type TabsProps = { activeId: string; dirtyKeys: Set<string>; narrow: boolean; onOpen: (id: string) => void };

/** Chọn trang web cần sửa: tab trên máy tính, select trên điện thoại; dấu • = trang có thay đổi chưa lưu. */
export const WebsitePageTabs = ({ activeId, dirtyKeys, narrow, onOpen }: TabsProps) => {
  const mark = (page: (typeof SITE_PAGES)[number]) => page.sections.some((s) => dirtyKeys.has(s.key)) && ' •';
  return narrow ? (
    <select className="select website-page-select" aria-label="Chọn trang website" value={activeId} onChange={(e) => onOpen(e.target.value)}>
      {SITE_PAGES.map((page) => (
        <option key={page.id} value={page.id}>
          {page.label}
          {mark(page)}
        </option>
      ))}
    </select>
  ) : (
    <div className="website-tabs segmented">
      {SITE_PAGES.map((page) => (
        <button type="button" key={page.id} className={page.id === activeId ? 'active' : undefined} onClick={() => onOpen(page.id)}>
          {page.label}
          {mark(page)}
        </button>
      ))}
    </div>
  );
};

export const WebsiteLangSwitch = ({ lang, onChange }: { lang: EditLang; onChange: (lang: EditLang) => void }) => (
  <div className="website-lang" role="group" aria-label="Ngôn ngữ đang sửa">
    <span className="cell-muted">Đang sửa bản:</span>
    <div className="segmented">
      <button type="button" className={lang === 'vi' ? 'active' : undefined} onClick={() => onChange('vi')}>
        Tiếng Việt
      </button>
      <button type="button" className={lang === 'en' ? 'active' : undefined} onClick={() => onChange('en')}>
        English
      </button>
    </div>
    {lang === 'en' && <span className="cell-muted">Chỉ hiện ô chữ — ảnh, link và tuỳ chọn dùng chung cho cả hai ngôn ngữ.</span>}
  </div>
);

type LinkCardProps = { label: string; screen: string; to: string; onClick: (event: MouseEvent, to: string) => void };

/** Mục đã có màn hình sửa riêng: chỉ hiện thẻ dẫn sang đó. */
export const DedicatedLinkCard = ({ label, screen, to, onClick }: LinkCardProps) => (
  <div className="card website-linkcard">
    <div>
      <strong>{label}</strong>
      <p className="website-hint">Mục này sửa ở màn hình «{screen}»</p>
    </div>
    <Link to={to} className="btn btn-outline" onClick={(event) => onClick(event, to)}>
      Mở màn hình sửa →
    </Link>
  </div>
);
