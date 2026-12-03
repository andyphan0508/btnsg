// Cửa sổ màn chiếu (/do-kinh-thanh/phong/:pin/man-chieu): bảng điều khiển mở ra trên màn hình thứ 2.
// Tự nối WebSocket riêng (view 'display', cùng host key trong localStorage) — chỉ nhận dữ liệu công khai.
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { FiMaximize } from 'react-icons/fi';
import Stage, { stageView } from './Stage';
import { readHost, useRoom } from './useRoom';
import './quiz.css';

const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());

export default function QuizDisplayScreen() {
  const { pin = '' } = useParams();
  const host = useMemo(() => readHost(pin), [pin]);
  const { state, error, online } = useRoom(pin, host?.hostKey, 'display');
  const [full, setFull] = useState(() => Boolean(document.fullscreenElement));
  const [noFull, setNoFull] = useState(false); // trình duyệt không cho toàn màn hình → thôi nhắc
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    document.title = `Màn chiếu · ${pin}`;
    const onFull = () => setFull(Boolean(document.fullscreenElement));
    let timer: number | undefined;
    // Chuột đứng yên 2,5 giây → ẩn con trỏ.
    const onMove = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), 2500);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') toggleFull().catch(() => setNoFull(true));
    };
    onMove();
    document.addEventListener('fullscreenchange', onFull);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('fullscreenchange', onFull);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('keydown', onKey);
    };
  }, [pin]);

  if (!host || error) {
    return (
      <div className="qs-screen qs-msg">
        <h1>{error || 'Cửa sổ này không giữ quyền màn chiếu của phòng'}</h1>
        <p>Hãy mở lại màn chiếu từ bảng điều khiển trên máy đã bấm “Bắt đầu chơi”.</p>
      </div>
    );
  }

  const ended = state?.phase === 'final' && state.podium;
  return (
    <div className={`qs-screen${idle ? ' is-idle' : ''}`}>
      {state ? <Stage view={stageView(state)} pin={pin} /> : <p className="qs-msg">Đang kết nối phòng…</p>}
      {state && !online && !ended && <span className="qs-reconnect">Đang nối lại…</span>}
      {!full && !noFull && (
        <button type="button" className="qs-fs" onClick={() => toggleFull().catch(() => setNoFull(true))}>
          <span>
            <FiMaximize /> Bấm vào đây (hoặc phím F) để toàn màn hình
          </span>
        </button>
      )}
    </div>
  );
}
