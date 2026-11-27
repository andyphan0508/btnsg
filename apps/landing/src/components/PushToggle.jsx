import { useEffect, useState } from "react";
import { PiBell, PiBellRinging } from "react-icons/pi";
import {
  getPermission,
  hasActiveSubscription,
  isPushConfigured,
  isInAppBrowser,
  isPushSupported,
  copyPageLink,
  needsIosHomeScreenInstall,
  registerServiceWorker,
  subscribeToPush,
  unsubscribeFromPush,
} from "../lib/push.js";

import { t } from "../lib/i18n.js";
/**
 * Nút bật/tắt nhận thông báo — đặt ở footer để người đã đăng ký
 * luôn có chỗ thay đổi lựa chọn.
 */
export default function PushToggle() {
  const [supported, setSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [permission, setPermissionState] = useState("default");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isPushConfigured || !isPushSupported()) return;
    setSupported(true);
    setPermissionState(getPermission());
    registerServiceWorker().catch(() => {});
    hasActiveSubscription().then(setSubscribed);
  }, []);

  if (isPushConfigured && isInAppBrowser()) {
    return (
      <div className="push-toggle">
        <span className="push-toggle-msg">{t("Mở trang bằng Safari hoặc Chrome để nhận thông báo")}</span>
        <button
          type="button"
          className="chip"
          onClick={async () => setCopied(await copyPageLink())}
        >
          <span>{copied ? t("Đã sao chép") : t("Sao chép link")}</span>
        </button>
      </div>
    );
  }

  if (!supported) return null;

  const handleToggle = async () => {
    setBusy(true);
    setMessage(null);
    try {
      if (subscribed) {
        await unsubscribeFromPush();
        setSubscribed(false);
        setMessage(t("Đã tắt thông báo."));
      } else {
        if (needsIosHomeScreenInstall()) {
          setMessage(
            t('Trên iPhone/iPad: bấm nút Chia sẻ → "Thêm vào MH chính", mở web từ biểu tượng đó rồi bật lại.'),
          );
          setBusy(false);
          return;
        }
        const result = await subscribeToPush();
        if (result.ok) {
          setSubscribed(true);
          setMessage(t("Đã bật thông báo."));
        } else if (result.reason === "denied") {
          setPermissionState("denied");
          setMessage(t("Bạn đã chặn thông báo — hãy bật lại trong cài đặt trình duyệt."));
        } else {
          setMessage(result.reason || t("Chưa bật được, vui lòng thử lại sau."));
        }
      }
    } catch {
      setMessage(t("Có lỗi xảy ra, vui lòng thử lại."));
    } finally {
      setBusy(false);
      setTimeout(() => setMessage(null), 6000);
    }
  };

  return (
    <div className="push-toggle">
      <button
        type="button"
        className={`chip${subscribed ? " is-active" : ""}`}
        onClick={handleToggle}
        disabled={busy || permission === "denied"}
        title={
          permission === "denied"
            ? t("Thông báo đang bị chặn trong cài đặt trình duyệt")
            : subscribed
              ? t("Tắt nhận thông báo")
              : t("Bật nhận thông báo tin tức & lịch sinh hoạt")
        }
      >
        {subscribed ? <PiBellRinging aria-hidden="true" /> : <PiBell aria-hidden="true" />}
        <span>
          {busy
            ? t("Đang xử lý…")
            : permission === "denied"
              ? t("Thông báo bị chặn")
              : subscribed
                ? t("Đang nhận thông báo")
                : t("Nhận thông báo")}
        </span>
      </button>
      {message && <span className="push-toggle-msg">{message}</span>}
    </div>
  );
}
