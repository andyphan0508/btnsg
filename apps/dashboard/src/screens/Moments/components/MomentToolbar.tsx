import { FiSearch, FiX } from 'react-icons/fi';

export type SortMode = 'newest' | 'oldest' | 'program';
export type MomentFilters = { search: string; week: string; program: string; tag: string; sort: SortMode };
export const EMPTY_FILTERS: MomentFilters = { search: '', week: '', program: '', tag: '', sort: 'newest' };
/** Giá trị lọc đặc biệt: ảnh chưa gắn chương trình. */
export const NO_PROGRAM = '__none__';

type MomentToolbarProps = {
  filters: MomentFilters;
  weeks: [string, string][];
  albums: string[];
  onChange: (patch: Partial<MomentFilters>) => void;
};

/** Tìm kiếm + lọc tuần / chương trình + sắp xếp. */
const MomentToolbar = ({ filters, weeks, albums, onChange }: MomentToolbarProps) => {
  const hasActive = Boolean(filters.search || filters.week || filters.program || filters.tag);
  return (
    <div className="toolbar" style={{ marginBottom: 14 }}>
      <div style={styles.searchWrap}>
        <FiSearch style={styles.searchIcon} />
        <input
          className="input"
          style={{ paddingLeft: 34 }}
          value={filters.search}
          placeholder="Tìm theo chú thích, chương trình, tag…"
          onChange={(e) => onChange({ search: e.target.value })}
        />
      </div>
      {weeks.length > 0 && (
        <select className="select" style={styles.filter} value={filters.week} onChange={(e) => onChange({ week: e.target.value })}>
          <option value="">Mọi tuần</option>
          {weeks.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      )}
      <select className="select" style={styles.filter} value={filters.program} onChange={(e) => onChange({ program: e.target.value })}>
        <option value="">Mọi chương trình</option>
        <option value={NO_PROGRAM}>Chưa gắn chương trình</option>
        {albums.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
      <select
        className="select"
        style={styles.filter}
        value={filters.sort}
        onChange={(e) => onChange({ sort: e.target.value as SortMode })}
        aria-label="Sắp xếp"
      >
        <option value="newest">Sắp xếp: Mới nhất</option>
        <option value="oldest">Sắp xếp: Cũ nhất</option>
        <option value="program">Sắp xếp: Chương trình A–Z</option>
      </select>
      {hasActive && (
        <button type="button" className="btn btn-outline btn-sm" onClick={() => onChange({ search: '', week: '', program: '', tag: '' })}>
          <FiX /> Xóa lọc
        </button>
      )}
    </div>
  );
};

export default MomentToolbar;

const styles = {
  searchWrap: { position: 'relative' as const, flex: '1 1 200px', minWidth: 180 },
  searchIcon: { position: 'absolute' as const, left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-3)' },
  filter: { width: 'auto', minWidth: 155 },
};
