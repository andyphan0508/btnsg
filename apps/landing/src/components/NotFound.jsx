import EmptyState from "./EmptyState.jsx";
import { t } from "../lib/i18n.js";

/** Trang 404 dùng chung (route `*` và slug hoạt động không tồn tại). */
export default function NotFound() {
  return (
    <main className="section wrap">
      <EmptyState
        icon="notFound"
        eyebrow="404"
        title={t("Không tìm thấy trang này")}
        description={t("Đường dẫn bạn truy cập có thể đã thay đổi hoặc không còn tồn tại.")}
        action={{ label: t("Về trang chủ"), to: "/", icon: "back" }}
        secondaryAction={{ label: t("Xem lịch sinh hoạt"), to: "/sinh-hoat" }}
      />
    </main>
  );
}
