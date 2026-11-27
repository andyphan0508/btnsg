/**
 * RollText: giữ API thống nhất cho các nút CTA với văn bản tĩnh rõ ràng, không tách lớp gây cắt dấu tiếng Việt.
 */
export default function RollText({ text, className = "" }) {
  if (!text) return null;
  return <span className={className}>{text}</span>;
}
