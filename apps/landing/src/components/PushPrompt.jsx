import { useEffect, useState } from "react";
import { PiBellRinging, PiCheckCircle, PiExport, PiX } from "react-icons/pi";
import { m, AnimatePresence } from "motion/react";
import {
  getPermission,
  hasActiveSubscription,
  isPushConfigured,
  isInAppBrowser,
  isPushSupported,
  copyPageLink,
  needsIosHomeScreenInstall,
  subscribeToPush,
} from "../lib/push.js";

import { t } from "../lib/i18n.js";
const STORAGE_KEY = "btnsg-push-prompt";
const SNOOZE_DAYS = 7;
const SHOW_DELAY_MS = 4000;
const VISITS_KEY = "btnsg-visits";

// Đếm lượt mở trang; chỉ hỏi từ lần thứ 2 để khách mới không bị làm phiền ngay.
const countVisit = () => {
  try {
    const n = Number(localStorage.getItem(VISITS_KEY) || 0) + 1;
    localStorage.setItem(VISITS_KEY, String(n));
    return n;
  } catch {
    return 2;
  }
};

const isSnoozed = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const { dismissedAt } = JSON.parse(raw);
    if (!dismissedAt) return false;
    return Date.now() - dismissedAt < SNOOZE_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
};

const snooze = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ dismissedAt: Date.now() }));
  } catch {}
};

export default function PushPrompt() {
  const [visible, setVisible] = useState(false);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState(null);
  const [inApp] = useState(isInAppBrowser);
  const [iosNeedsInstall] = useState(() => !isInAppBrowser() && needsIosHomeScreenInstall());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isPushConfigured) return undefined;
    if (countVisit() < 2 || isSnoozed()) return undefined;

    if (inApp) {
      const timer = setTimeout(() => setVisible(true), SHOW_DELAY_MS);
      return () => clearTimeout(timer);
    }

    if (iosNeedsInstall) {
      const timer = setTimeout(() => setVisible(true), SHOW_DELAY_MS);
      return () => clearTimeout(timer);
    }

    if (!isPushSupported()) return undefined;
    if (getPermission() !== "default") return undefined;

    let cancelled = false;
    let timer;
    hasActiveSubscription().then((active) => {
      if (active || cancelled) return;
      timer = setTimeout(() => {
        if (!cancelled) setVisible(true);
      }, SHOW_DELAY_MS);
    });

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [iosNeedsInstall, inApp]);

  const handleAccept = async () => {
    setStatus("working");
    setError(null);
    try {
      const result = await subscribeToPush();
      if (result.ok) {
        setStatus("done");
        setTimeout(() => setVisible(false), 2600);
      } else {
        setStatus("error");
        setError(
          result.reason === "denied"
            ? t("Bạn đã chặn thông báo. Có thể bật lại trong cài đặt trình duyệt.")
            : result.reason === "not-configured"
              ? t("Website chưa bật tính năng thông báo.")
              : result.reason || t("Chưa đăng ký được, vui lòng thử lại sau."),
        );
        if (result.reason === "denied") setTimeout(() => setVisible(false), 3200);
      }
    } catch (err) {
      setStatus("error");
      setError(err.message || t("Chưa đăng ký được, vui lòng thử lại sau."));
    }
  };

  const handleDismiss = () => {
    snooze();
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <m.div
          className="push-prompt glass is-solid"
          role="dialog"
          aria-label={t("Nhận thông báo từ Ban Thanh Niên")}
          initial={{ opacity: 0, y: 30, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.95 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          <button onClick={handleDismiss} type="button" aria-label={t("Đóng")} className="push-close">
            <PiX />
          </button>

          <span className="icon-tile">{status === "done" ? <PiCheckCircle /> : <PiBellRinging />}</span>

          <div>
            {inApp ? (
              <>
                <strong className="push-title">{t("Theo dõi Ban Thanh Niên?")}</strong>
                <p className="push-text">{t("Mở trang bằng Safari hoặc Chrome để nhận thông báo")}</p>
                <div className="push-actions">
                  <button
                    className="btn btn-sun btn-sm"
                    onClick={async () => setCopied(await copyPageLink())}
                    type="button"
                  >
                    {copied ? t("Đã sao chép") : t("Sao chép link")}
                  </button>
                  <button className="btn btn-glass btn-sm" onClick={handleDismiss} type="button">
                    {t("Để sau")}
                  </button>
                </div>
              </>
            ) : iosNeedsInstall ? (
              <>
                <strong className="push-title">{t("Theo dõi Ban Thanh Niên?")}</strong>
                <p className="push-text">
                  {t("Trên iPhone/iPad, hãy")} <strong>{t("thêm trang này vào Màn hình chính")}</strong>{" "}
                  {t("trước — bấm nút")} <PiExport aria-hidden="true" /> <strong>{t("Chia sẻ")}</strong>{" "}
                  {t("→ chọn")} <strong>"{t("Thêm vào MH chính")}"</strong>.
                </p>
                <div className="push-actions">
                  <button className="btn btn-sun btn-sm" onClick={handleDismiss} type="button">
                    {t("Đã hiểu")}
                  </button>
                </div>
              </>
            ) : status === "done" ? (
              <>
                <strong className="push-title">{t("Đã bật thông báo")}</strong>
                <p className="push-text">{t("Bạn sẽ nhận được tin mới và nhắc lịch sinh hoạt.")}</p>
              </>
            ) : (
              <>
                <strong className="push-title">{t("Theo dõi Ban Thanh Niên?")}</strong>
                <p className="push-text">
                  {t("Nhận thông báo khi có tin tức mới và nhắc lịch sinh hoạt sắp tới.")}
                </p>
                {error && <p className="push-error">{error}</p>}
                <div className="push-actions">
                  <button
                    className="btn btn-sun btn-sm"
                    onClick={handleAccept}
                    disabled={status === "working"}
                    type="button"
                  >
                    {status === "working" ? t("Đang bật…") : t("Nhận thông báo")}
                  </button>
                  <button className="btn btn-glass btn-sm" onClick={handleDismiss} type="button">
                    {t("Để sau")}
                  </button>
                </div>
              </>
            )}
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
