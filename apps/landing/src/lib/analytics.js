// Thống kê truy cập tự làm: không cookie, không localStorage, không IP, không fingerprint.
// Mỗi lần xem trang = một view_id; chỉ tính thời gian tab đang hiển thị; gửi bằng sendBeacon khi ẩn tab / rời trang / đổi route.
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const ENDPOINT = "/api/track";
const MIN_MS = 300;

let memorySid = null;
let view = null; // { id, path, startedAt, acc, since, ref }
let sessionHasView = false;
let bound = false;

const uuid = () => crypto.randomUUID();

function enabled() {
  try {
    if (navigator.doNotTrack === "1" || navigator.globalPrivacyControl === true) return false;
    // Trang đang nhúng trong khung (VD xem trước ở dashboard Website) → không phải lượt xem thật.
    if (window.parent !== window) return false;
    const dev = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    return !dev || new URLSearchParams(location.search).get("track") === "1";
  } catch {
    return false;
  }
}

function sessionId() {
  try {
    let id = sessionStorage.getItem("btnsg-sid");
    if (!id) {
      id = uuid();
      sessionStorage.setItem("btnsg-sid", id);
    }
    return id;
  } catch {
    return (memorySid ??= uuid());
  }
}

function device() {
  const coarse = matchMedia("(pointer:coarse)").matches;
  if (!coarse) return "desktop";
  return innerWidth < 768 ? "mobile" : "tablet";
}

function referrerHost() {
  try {
    const host = new URL(document.referrer).host;
    return host && host !== location.host ? host : "";
  } catch {
    return "";
  }
}

const visible = () => document.visibilityState === "visible";

function pause() {
  if (view?.since != null) {
    view.acc += performance.now() - view.since;
    view.since = null;
  }
}

function send() {
  if (!view) return;
  const ms = Math.round(view.acc);
  if (ms < MIN_MS) return;
  try {
    const body = JSON.stringify({
      v: view.id,
      s: sessionId(),
      p: view.path,
      r: view.ref,
      d: device(),
      l: document.documentElement.lang?.startsWith("en") ? "en" : "vi",
      ms,
      t: view.startedAt,
    });
    const ok = navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: "text/plain;charset=UTF-8" }));
    if (!ok) fetch(ENDPOINT, { method: "POST", keepalive: true, body }).catch(() => {});
  } catch {
    /* thống kê không bao giờ được làm hỏng trang */
  }
}

function onVisibility() {
  if (!view) return;
  if (visible()) view.since ??= performance.now();
  else {
    pause();
    send();
  }
}

function onPageHide() {
  pause();
  send();
}

export function startView(path) {
  try {
    if (!enabled()) return;
    if (!bound) {
      bound = true;
      document.addEventListener("visibilitychange", onVisibility);
      addEventListener("pagehide", onPageHide);
    }
    if (view) {
      pause();
      send();
    }
    view = {
      id: uuid(),
      path,
      startedAt: new Date().toISOString(),
      acc: 0,
      since: visible() ? performance.now() : null,
      ref: sessionHasView ? "" : referrerHost(),
    };
    sessionHasView = true;
  } catch {
    view = null;
  }
}

/** Gọi một lần trong router: mỗi lần pathname đổi là một lượt xem mới (bỏ qua ?query và #hash). */
export function useAnalytics() {
  const { pathname } = useLocation();
  useEffect(() => {
    startView(pathname.length > 1 ? pathname.replace(/\/+$/, "") || "/" : pathname);
  }, [pathname]);
}
