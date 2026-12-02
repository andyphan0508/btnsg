import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { PiCaretLeft, PiCaretRight } from "react-icons/pi";
import { t } from "../lib/i18n.js";

/** Lưới bài 4 cột × 2 hàng. */
export const PAGE_SIZE = 8;

/**
 * Chia danh sách thành trang; trang 1 có thể chứa số bài khác (VD 1 bài lớn + 4 bài nhỏ = 5).
 * Số trang nằm trên URL (?trang=2) → bấm Quay lại hay chia sẻ link vẫn mở đúng trang.
 * resetKey đổi (ô tìm kiếm, bộ lọc) → về trang 1.
 */
export function usePaged(items, { first = PAGE_SIZE, size = PAGE_SIZE, param = "trang", resetKey = "" } = {}) {
  const [params, setParams] = useSearchParams();
  const total = items.length <= first ? 1 : 1 + Math.ceil((items.length - first) / size);
  const page = Math.min(Math.max(1, Number(params.get(param)) || 1), total);
  const start = page === 1 ? 0 : first + (page - 2) * size;
  const pageItems = items.slice(start, page === 1 ? first : start + size);

  const setPage = (p) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (p > 1) next.set(param, String(p));
      else next.delete(param);
      return next;
    });

  const lastKey = useRef(resetKey);
  useEffect(() => {
    if (lastKey.current === resetKey) return;
    lastKey.current = resetKey;
    if (params.get(param)) setPage(1);
  }, [resetKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return { page, total, pageItems, setPage };
}

/** Thanh số trang: ‹ Trước 1 … 4 5 6 … 12 Sau ›. scrollTo = id phần tử cuộn tới sau khi đổi trang. */
export default function Pagination({ page, total, onChange, scrollTo }) {
  if (total <= 1) return null;
  const nums = [];
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== "…") nums.push("…");
  }
  const go = (p) => {
    if (p < 1 || p > total || p === page) return;
    onChange(p);
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (scrollTo) document.getElementById(scrollTo)?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  };
  return (
    <nav className="pagination" aria-label={t("Phân trang")}>
      <button className="chip" onClick={() => go(page - 1)} disabled={page === 1} type="button">
        <PiCaretLeft aria-hidden="true" />
        <span>{t("Trước")}</span>
      </button>
      {nums.map((p, i) =>
        p === "…" ? (
          <span key={`gap-${i}`} className="page-gap">
            …
          </span>
        ) : (
          <button
            key={p}
            className={`page-num${p === page ? " is-active" : ""}`}
            onClick={() => go(p)}
            aria-current={p === page ? "page" : undefined}
            aria-label={t("Trang {n}", { n: p })}
            type="button"
          >
            {p}
          </button>
        ),
      )}
      <button className="chip" onClick={() => go(page + 1)} disabled={page === total} type="button">
        <span>{t("Sau")}</span>
        <PiCaretRight aria-hidden="true" />
      </button>
    </nav>
  );
}
