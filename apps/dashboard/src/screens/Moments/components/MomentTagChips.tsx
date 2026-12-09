/** Giá trị lọc đặc biệt: ảnh chưa gắn tag. */
export const UNTAGGED = '__untagged__';

type MomentTagChipsProps = {
  total: number;
  untagged: number;
  tagCounts: [string, number][];
  active: string;
  /** Bấm lại chip đang chọn thì bỏ lọc. */
  onChange: (tag: string) => void;
};

/** Thanh lọc nhanh theo tag. */
const MomentTagChips = ({ total, untagged, tagCounts, active, onChange }: MomentTagChipsProps) => {
  if (tagCounts.length === 0 && untagged === 0) return null;
  const chip = (value: string, label: string) => (
    <button
      key={value || '__all__'}
      type="button"
      className={`btn btn-sm ${active === value ? 'btn-primary' : 'btn-outline'}`}
      onClick={() => onChange(value && active === value ? '' : value)}
    >
      {label}
    </button>
  );
  return (
    <div className="moment-filter-chips">
      {chip('', `Tất cả (${total})`)}
      {untagged > 0 && chip(UNTAGGED, `Chưa gắn tag (${untagged})`)}
      {tagCounts.map(([tag, count]) => chip(tag, `#${tag} (${count})`))}
    </div>
  );
};

export default MomentTagChips;
