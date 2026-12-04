// Nhạc nền màn chiếu Đố Kinh Thánh: phòng chờ → trong lúc chơi → bục vinh quang (theo theme.music).
// Âm lượng/tắt tiếng chỉnh ở bảng điều khiển, lưu localStorage theo mã phòng → cửa sổ màn chiếu (cùng trình duyệt)
// nhận qua sự kiện 'storage'.
import { useCallback, useEffect, useRef, useState } from 'react';
import { imageUrl } from '../../lib/images';
import type { QuizTheme } from '../../api/quizApi';
import type { Phase } from './useRoom';

export type MusicPrefs = { muted: boolean; volume: number };
const keyOf = (pin: string) => `quiz-music-${pin}`;
const read = (pin: string): MusicPrefs => {
  try {
    return { muted: false, volume: 1, ...JSON.parse(localStorage.getItem(keyOf(pin)) ?? '{}') };
  } catch {
    return { muted: false, volume: 1 };
  }
};

export function useMusicPrefs(pin: string): [MusicPrefs, (next: MusicPrefs) => void] {
  const [prefs, setPrefs] = useState(() => read(pin));
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === keyOf(pin) && setPrefs(read(pin));
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [pin]);
  const save = useCallback(
    (next: MusicPrefs) => {
      localStorage.setItem(keyOf(pin), JSON.stringify(next));
      setPrefs(next);
    },
    [pin],
  );
  return [prefs, save];
}

/** Bài đang phải phát theo giai đoạn; đang tổng kết (chưa công bố) thì im. */
export const trackFor = (theme: QuizTheme | undefined, phase: Phase, podium: boolean): string | undefined => {
  const m = theme?.music;
  if (!m) return undefined;
  if (phase === 'lobby') return m.lobby;
  if (phase === 'final') return podium ? m.podium : undefined;
  return m.question;
};

/**
 * Phát nhạc (lặp lại) khi `enabled`. Trình duyệt chặn tự phát khi chưa bấm gì → blocked = true,
 * gọi unlock() trong một cú bấm để bật.
 */
export function useStageMusic(track: string | undefined, theme: QuizTheme | undefined, prefs: MusicPrefs, enabled: boolean) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [blocked, setBlocked] = useState(false);
  const src = enabled && track ? imageUrl(track) : '';

  useEffect(() => {
    const audio = (audioRef.current ??= Object.assign(new Audio(), { loop: true, preload: 'auto' }));
    if (!src) {
      audio.pause();
      return;
    }
    if (audio.src !== src) audio.src = src;
    audio.play().then(
      () => setBlocked(false),
      (e: DOMException) => e.name === 'NotAllowedError' && setBlocked(true),
    );
  }, [src]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = Math.min(1, Math.max(0, (theme?.music?.volume ?? 0.6) * prefs.volume));
    audio.muted = prefs.muted;
  }, [src, theme?.music?.volume, prefs.muted, prefs.volume]);

  useEffect(() => () => audioRef.current?.pause(), []);

  const unlock = useCallback(() => {
    const audio = audioRef.current;
    if (audio?.src) audio.play().then(() => setBlocked(false), () => {});
  }, []);
  return { blocked: blocked && Boolean(src), unlock, playing: Boolean(src) };
}
