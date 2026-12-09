type MomentStatsProps = { total: number; albums: number; weeks: number; untagged: number };

/** 4 ô số liệu đầu trang Ảnh. */
const MomentStats = ({ total, albums, weeks, untagged }: MomentStatsProps) => {
  const items: [string, number][] = [
    ['Tổng số ảnh', total],
    ['Chương trình / Album', albums],
    ['Số tuần đã lưu', weeks],
    ['Chưa gắn tag', untagged],
  ];
  return (
    <div className="stat-grid">
      {items.map(([label, value]) => (
        <div key={label} className="stat-card">
          <span className="stat-label">{label}</span>
          <span className="stat-value">{value}</span>
        </div>
      ))}
    </div>
  );
};

export default MomentStats;
