import { Link } from "react-router-dom";
import { PiTag } from "react-icons/pi";

/** Hàng thẻ (tag) — mỗi thẻ dẫn tới trang /the/<tag> gom bài viết, bài giảng và ảnh cùng thẻ. */
export default function TagChips({ tags }) {
  if (!tags?.length) return null;
  return (
    <div className="chip-row tag-chips">
      {tags.map((tag) => (
        <Link key={tag} className="chip" to={`/the/${encodeURIComponent(tag)}`}>
          <PiTag aria-hidden="true" />
          {tag}
        </Link>
      ))}
    </div>
  );
}
