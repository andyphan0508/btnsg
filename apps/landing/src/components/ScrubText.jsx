import { Fragment } from "react";

/**
 * Đoạn văn tuyên ngôn biên tập: hiển thị rõ ràng, độ tương phản đầy đủ ngay khi mở trang,
 * nhấn nhẹ cụm từ nổi bật bằng màu chủ đạo.
 */
export default function ScrubText({ as: Tag = "p", className = "", parts }) {
  return (
    <Tag className={`manifesto-copy ${className}`}>
      {parts.map((part, idx) => {
        if (part.node) return null;
        const isHighlight = typeof part === "object" && Boolean(part.hl);
        const text = (isHighlight ? part.hl : typeof part === "string" ? part : part.text || "").trim();
        if (!text) return null;
        return (
          <Fragment key={idx}>
            {idx > 0 && " "}
            {isHighlight ? <span className="manifesto-hl">{text}</span> : text}
          </Fragment>
        );
      })}
    </Tag>
  );
}
