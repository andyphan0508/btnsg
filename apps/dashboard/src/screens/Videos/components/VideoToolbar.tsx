import { FiSearch } from 'react-icons/fi';
import { VIDEO_CATEGORIES } from '../videoModel';

type VideoToolbarProps = {
  search: string;
  onSearch: (value: string) => void;
  category: string;
  onCategory: (value: string) => void;
  total: number;
};

/** Ô tìm + lọc chuyên mục. category 'all' = mọi chuyên mục. */
const VideoToolbar = ({ search, onSearch, category, onCategory, total }: VideoToolbarProps) => (
  <div className="toolbar">
    <div className="search-wrap" style={{ flex: 1, minWidth: 220 }}>
      <FiSearch className="search-icon" />
      <input
        className="input search-input"
        placeholder="Tìm theo tiêu đề, mô tả, chuyên mục…"
        value={search}
        onChange={(e) => onSearch(e.target.value)}
      />
    </div>
    <select className="select" style={{ width: 'auto', minWidth: 210 }} value={category} onChange={(e) => onCategory(e.target.value)}>
      <option value="all">Tất cả chuyên mục ({total})</option>
      {VIDEO_CATEGORIES.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
    </select>
  </div>
);

export default VideoToolbar;
