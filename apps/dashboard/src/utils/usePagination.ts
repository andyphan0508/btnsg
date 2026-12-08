import { useEffect, useMemo, useState } from 'react';

/**
 * Phân trang phía trình duyệt cho mọi danh sách trong dashboard.
 * resetKey: đổi (tìm kiếm, bộ lọc, sắp xếp…) thì quay về trang 1.
 */
export function usePagination<T>(items: T[], defaultPageSize = 10, resetKey: string = '') {
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSizeState] = useState<number>(defaultPageSize);

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [resetKey]);

  const pageItems = useMemo(
    () => items.slice((safePage - 1) * pageSize, safePage * pageSize),
    [items, safePage, pageSize],
  );

  const setPageSize = (size: number) => {
    setPageSizeState(size);
    setPage(1);
  };

  return { page: safePage, setPage, pageSize, setPageSize, totalPages, total, pageItems };
}
