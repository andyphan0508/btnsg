import { FiPrinter } from 'react-icons/fi';
import { EXPENSE_CATEGORIES } from '@btnsg/shared';

export type FinanceFilters = { search: string; type: string; category: string; month: string };

type Props = { filters: FinanceFilters; hasFilter: boolean; onChange: (patch: Partial<FinanceFilters>) => void; onClear: () => void };

const FinanceToolbar = ({ filters, hasFilter, onChange, onClear }: Props) => (
  <div className="toolbar">
    <input
      className="input"
      placeholder="Tìm theo ghi chú, người nhận, số phiếu, hoạt động…"
      value={filters.search}
      onChange={(e) => onChange({ search: e.target.value })}
    />
    <select className="select" value={filters.type} onChange={(e) => onChange({ type: e.target.value })}>
      <option value="all">Thu &amp; chi</option>
      <option value="income">Chỉ khoản thu</option>
      <option value="expense">Chỉ khoản chi</option>
    </select>
    <select className="select" value={filters.category} onChange={(e) => onChange({ category: e.target.value })}>
      <option value="all">Tất cả hạng mục</option>
      {EXPENSE_CATEGORIES.map((category) => (
        <option key={category} value={category}>{category}</option>
      ))}
    </select>
    <input type="month" className="input" value={filters.month} onChange={(e) => onChange({ month: e.target.value })} title="Lọc theo tháng" />
    {hasFilter && (
      <button type="button" className="btn btn-ghost btn-sm" onClick={onClear}>
        Bỏ lọc
      </button>
    )}
  </div>
);

export const FinanceBulkBar = ({ count, onPrint, onClear }: { count: number; onPrint: () => void; onClear: () => void }) =>
  count > 0 ? (
    <div className="bulk-bar">
      <span className="bulk-count">Đã chọn {count} giao dịch</span>
      <button type="button" className="btn btn-primary btn-sm" onClick={onPrint}>
        <FiPrinter /> Tải {count} phiếu (PDF gộp)
      </button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onClear}>
        Bỏ chọn
      </button>
    </div>
  ) : null;

export default FinanceToolbar;
