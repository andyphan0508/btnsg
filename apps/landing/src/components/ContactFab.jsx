import { extProps } from "../lib/links.js";
import { useEffect, useRef, useState } from "react";
import {
  PiArrowRight,
  PiChatCircleDots,
  PiCheckCircle,
  PiFacebookLogo,
  PiPaperPlaneTilt,
  PiWarningCircle,
  PiX,
} from "react-icons/pi";
import { m, AnimatePresence } from "motion/react";
import { content } from "../lib/siteContent.js";
import {
  CONTACT_OPEN_EVENT,
  getCachedThread,
  hasContactToken,
  readThread,
  resetContactThread,
  sendThreadMessage,
} from "../lib/contact.js";
import { useScrollLock } from "../lib/scroll.js";

import { t } from "../lib/i18n.js";
/**
 * FAB (nút nổi) góc phải dưới — mở panel kính "Kết nối":
 * gửi tin nhắn đến banthanhniensaigon@gmail.com qua Apps Script webhook.
 * Các nút "Nhắn tin cho Ban" khác trên trang mở panel này qua openContactPanel().
 */
const timeFmt = (iso) =>
  new Date(iso).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function ContactFab() {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({ name: "", contact: "", message: "", website: "" });
  const [thread, setThread] = useState(() => (hasContactToken() ? getCachedThread() : null));
  const [unread, setUnread] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const listRef = useRef(null);
  const { general } = content;
  useScrollLock(open);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(CONTACT_OPEN_EVENT, show);
    return () => window.removeEventListener(CONTACT_OPEN_EVENT, show);
  }, []);

  // Đóng bằng phím Esc
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const refresh = async () => {
    const next = await readThread();
    setThread(next);
    return next;
  };

  // Sau khi trang rảnh: nếu khách từng nhắn, kiểm tra có tin trả lời mới → chấm báo trên nút.
  useEffect(() => {
    if (!hasContactToken()) return undefined;
    const id = setTimeout(async () => {
      const next = await refresh();
      if (next?.unread) setUnread(true);
    }, 3000);
    return () => clearTimeout(id);
  }, []);

  // Mở panel → làm mới ngay (server đánh dấu đã xem); mở thì cứ 30 giây làm mới một lần khi tab đang hiện.
  useEffect(() => {
    if (!open) return undefined;
    setUnread(false);
    setConfirmReset(false);
    if (hasContactToken()) refresh();
    const id = setInterval(() => {
      if (!document.hidden && hasContactToken()) refresh();
    }, 30000);
    return () => clearInterval(id);
  }, [open]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread?.messages?.length, open]);

  const update = (field) => (e) => setFormData({ ...formData, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await sendThreadMessage({
        name: thread?.name || formData.name,
        contact: thread?.contact || formData.contact,
        message: formData.message,
        website: formData.website,
      });
      setFormData({ name: "", contact: "", message: "", website: "" });
      if (result.mode === "thread") {
        setThread(result.thread);
        setSent(true);
      } else {
        // Hộp thư chưa sẵn sàng: tin đã đi qua email như cũ, Ban trả lời qua thông tin khách để lại.
        setSent("email");
        setTimeout(() => setSent(false), 6000);
      }
    } catch (err) {
      setError(err.message || t("Gửi không thành công. Vui lòng thử lại sau."));
    } finally {
      setLoading(false);
    }
  };

  const startOver = () => {
    resetContactThread();
    setThread(null);
    setSent(false);
    setConfirmReset(false);
  };

  return (
    <>
      <AnimatePresence>
        {open && (
          <m.div
            className="fab-backdrop"
            onClick={() => setOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
        )}
      </AnimatePresence>

      <div className="contact-fab">
        <AnimatePresence>
          {open && (
            <m.div
              className="fab-panel glass is-solid"
              role="dialog"
              aria-label={t("Kết nối với Ban Thanh Niên")}
              initial={{ opacity: 0, scale: 0.92, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 18 }}
              transition={{ type: "spring", damping: 26, stiffness: 320 }}
            >
              <div className="fab-head">
                <div>
                  <p className="fab-status">
                    <span className="live-dot" /> {t("Hộp thư kết nối")}
                  </p>
                  <h3>{general.brand}</h3>
                  <p className="fab-sub">
                    {thread ? t("Trò chuyện với Ban Thanh Niên") : t("Lời nhắn sẽ chuyển thẳng về")}{" "}
                    {!thread && <strong>{general.email}</strong>}
                  </p>
                </div>
                <button
                  className="icon-btn"
                  onClick={() => setOpen(false)}
                  type="button"
                  aria-label={t("Đóng")}
                >
                  <PiX />
                </button>
              </div>

              <div className="fab-body">
                <a className="fab-fb" href={general.facebook} {...extProps(general.facebook)}>
                  <span className="fab-fb-icon">
                    <PiFacebookLogo />
                  </span>
                  <span className="fab-fb-text">
                    <strong>{t("Nhắn tin Fanpage")}</strong>
                    <small>{t("Kênh phản hồi nhanh nhất")}</small>
                  </span>
                  <PiArrowRight aria-hidden="true" />
                </a>

                <div className="fab-divider">
                  <span>{t("hoặc gửi lời nhắn tại đây")}</span>
                </div>

                {thread && (
                  <div className="fab-thread">
                    <div className="fab-saved">
                      <span>
                        {t("Đã lưu:")} {thread.name} · {thread.contact}
                      </span>
                      {confirmReset ? (
                        <span className="fab-confirm">
                          {t("Bắt đầu cuộc mới? Cuộc này sẽ không hiện lại trên trình duyệt này.")}{" "}
                          <button type="button" onClick={startOver}>{t("Đồng ý")}</button>{" "}
                          <button type="button" onClick={() => setConfirmReset(false)}>{t("Huỷ")}</button>
                        </span>
                      ) : (
                        <button type="button" onClick={() => setConfirmReset(true)}>{t("Bắt đầu cuộc mới")}</button>
                      )}
                    </div>
                    <div className="fab-msgs" ref={listRef} aria-live="polite">
                      {thread.messages.map((msg) => (
                        <div key={msg.id} className={`fab-msg is-${msg.sender}`}>
                          {msg.sender === "admin" && <small className="fab-msg-who">{t("Ban Thanh Niên")}</small>}
                          <p>{msg.body}</p>
                          <time dateTime={msg.created_at}>{timeFmt(msg.created_at)}</time>
                        </div>
                      ))}
                    </div>
                    <p className="fab-note">
                      {t("Ban sẽ trả lời tại đây — bạn quay lại trang này (cùng trình duyệt) để xem, hoặc Ban sẽ liên hệ qua thông tin bạn để lại.")}
                    </p>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="fab-form">
                  {!thread && (
                    <>
                      <div className="field">
                        <label htmlFor="fab-name">{t("Họ và tên")}</label>
                        <input
                          type="text"
                          id="fab-name"
                          required
                          maxLength={80}
                          autoComplete="name"
                          placeholder={t("Nhập họ và tên…")}
                          value={formData.name}
                          onChange={update("name")}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="fab-contact">{t("Email hoặc số điện thoại")}</label>
                        <input
                          type="text"
                          id="fab-contact"
                          required
                          maxLength={120}
                          placeholder={t("Email hoặc số điện thoại…")}
                          value={formData.contact}
                          onChange={update("contact")}
                        />
                      </div>
                      <input
                        type="text"
                        name="website"
                        tabIndex={-1}
                        autoComplete="off"
                        aria-hidden="true"
                        style={{ position: "absolute", left: "-9999px" }}
                        value={formData.website}
                        onChange={update("website")}
                      />
                    </>
                  )}
                  <div className="field">
                    <label htmlFor="fab-message">{thread ? t("Trả lời Ban") : t("Lời nhắn / Câu hỏi")}</label>
                    <textarea
                      id="fab-message"
                      rows={thread ? 2 : 3}
                      required
                      maxLength={2000}
                      placeholder={t("Nội dung bạn muốn nhắn gửi…")}
                      value={formData.message}
                      onChange={update("message")}
                    />
                  </div>

                  <button type="submit" disabled={loading} className="btn btn-sun fab-submit">
                    <span>{loading ? t("Đang gửi đi…") : thread ? t("Gửi") : t("Gửi về hộp thư Ban")}</span>
                    <span className="btn-icon">
                      <PiPaperPlaneTilt />
                    </span>
                  </button>

                  {sent === "email" && (
                    <m.div className="alert is-ok" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                      <PiCheckCircle aria-hidden="true" />
                      <span>
                        {t("Đã gửi thành công tới")} <strong>{general.email}</strong>{t("! Chúng mình sẽ sớm phản hồi cho bạn nhé.")}{" "}
                        {t("Ban sẽ liên hệ qua thông tin bạn để lại.")}
                      </span>
                    </m.div>
                  )}
                  {error && (
                    <m.div className="alert is-error" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                      <PiWarningCircle aria-hidden="true" />
                      <span>{error}</span>
                    </m.div>
                  )}
                </form>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          className={`fab-btn${open ? " is-open" : ""}`}
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={open ? t("Đóng bảng kết nối") : unread ? t("Kết nối với Ban Thanh Niên — có tin trả lời mới") : t("Kết nối với Ban Thanh Niên")}
        >
          <m.span
            key={open ? "close" : "open"}
            initial={{ rotate: -45, opacity: 0, scale: 0.8 }}
            animate={{ rotate: 0, opacity: 1, scale: 1 }}
            transition={{ duration: 0.2 }}
          >
            {open ? <PiX /> : <PiChatCircleDots />}
          </m.span>
          {unread && !open && <span className="fab-badge" aria-hidden="true" />}
        </button>
      </div>
    </>
  );
}
