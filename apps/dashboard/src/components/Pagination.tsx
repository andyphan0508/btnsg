import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

type PaginationProps = {
  page: number;
  totalPages: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  sizes?: number[];
  /** Nhãn đơn vị: "bài viết", "ảnh", "video"… */
  unit?: string;
};

/** Dãy số trang gọn: 1 … 4 5 6 … 20 */
const pageNumbers = (page: number, totalPages: number): (number | 'gap')[] => {
  const out: (number | 'gap')[] = [];
  for (let i = 1; i <= totalPages; i += 1) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) out.push(i);
    else if (out[out.length - 1] !== 'gap') out.push('gap');
  }
  return out;
};

/** Thanh phân trang dùng chung cho các danh sách trong dashboard. */
const Pagination = ({
  page,
  totalPages,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  sizes = [10, 20, 50],
  unit = 'mục',
}: PaginationProps) => {
  if (total <= Math.min(...sizes)) return null;

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const go = (next: number) => {
    onPageChange(next);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <nav className="pager" aria-label="Phân trang">
      <div className="pager-info">
        <span className="cell-muted">
          {from}–{to} / {total} {unit}
        </span>
        <label className="pager-size">
          <span className="cell-muted">Mỗi trang</span>
          <select className="select" value={pageSize} onChange={(e) => onPageSizeChange(Number(e.target.value))}>
            {sizes.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      {totalPages > 1 && (
        <div className="pager-nav">
          <button type="button" className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => go(page - 1)}>
            <FiChevronLeft /> Trước
          </button>
          {pageNumbers(page, totalPages).map((n, i) =>
            n === 'gap' ? (
              <span key={`gap-${i}`} className="pager-gap">
                …
              </span>
            ) : (
              <button
                key={n}
                type="button"
                className={`btn btn-sm ${n === page ? 'btn-primary' : 'btn-outline'}`}
                aria-current={n === page ? 'page' : undefined}
                onClick={() => go(n)}
              >
                {n}
              </button>
            ),
          )}
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={page >= totalPages}
            onClick={() => go(page + 1)}
          >
            Sau <FiChevronRight />
          </button>
        </div>
      )}
    </nav>
  );
};

export default Pagination;
