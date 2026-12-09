import type { Moment } from '../../../api/momentsApi';
import MomentTile, { type MomentTileActions } from './MomentTile';

export type MomentGroup = { key: string; label: string; items: Moment[] };

type MomentGridProps = MomentTileActions & {
  items: Moment[];
  /** Có thì hiện theo nhóm (tuần / chương trình), không thì lưới phẳng. */
  groups: MomentGroup[] | null;
  selectedIds: Set<string>;
  deletingId: string | null;
};

/** Lưới ảnh, phẳng hoặc gom nhóm. */
const MomentGrid = ({ items, groups, selectedIds, deletingId, ...actions }: MomentGridProps) => {
  const tiles = (list: Moment[]) => (
    <div style={styles.grid}>
      {list.map((m) => (
        <MomentTile key={m.id} moment={m} selected={selectedIds.has(m.id)} deleting={deletingId === m.id} {...actions} />
      ))}
    </div>
  );
  if (!groups) return tiles(items);
  return (
    <div style={styles.groupList}>
      {groups.map((group) => (
        <section key={group.key} style={styles.groupSection}>
          <header style={styles.groupHead}>
            <strong>{group.label}</strong>
            <span className="cell-muted">{group.items.length} ảnh</span>
          </header>
          {tiles(group.items)}
        </section>
      ))}
    </div>
  );
};

export default MomentGrid;

const styles = {
  groupList: { display: 'flex', flexDirection: 'column' as const, gap: 20 },
  groupSection: { display: 'flex', flexDirection: 'column' as const, gap: 10 },
  groupHead: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingBottom: 6,
    borderBottom: '1px solid var(--line)',
    fontSize: '0.92rem',
  },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(186px, 1fr))', gap: 12 },
};
