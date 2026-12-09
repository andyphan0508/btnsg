import type { MouseEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FiExternalLink, FiMaximize, FiMonitor, FiSidebar, FiUsers, FiVolume2, FiX } from 'react-icons/fi';
import type { MusicPrefs } from '../music';
import { fmtPin } from '../useRoom';
import { MusicControl } from './HostPanels';

export type SecondScreen = { extended: boolean; again: boolean; hint: string; open: () => void; clearHint: () => void };

export const HostNoAccess = ({ error }: { error?: string }) => (
  <div className="quiz-ctl qc-center">
    <h1>{error || 'Máy này không mở phòng này'}</h1>
    <p>Phòng chỉ điều khiển được trên máy đã bấm “Bắt đầu chơi”.</p>
    <Link className="qc-btn" to="/do-kinh-thanh">
      Về danh sách bộ đề
    </Link>
  </div>
);

type FloatProps = {
  primaryButton: ReactNode;
  musicBlocked: boolean;
  inGame: boolean;
  onUnlockMusic: () => void;
  onEnd: () => void;
  onFullscreen: () => void;
  onExitStage: () => void;
};

/** Chế độ 1 màn hình: thanh điều khiển nhỏ nổi trên màn chiếu. */
export const StageFloatControls = ({ primaryButton, musicBlocked, inGame, onUnlockMusic, onEnd, onFullscreen, onExitStage }: FloatProps) => (
  <div className="qc-float">
    {musicBlocked && (
      <button type="button" className="qc-icon" onClick={onUnlockMusic} title="Bật nhạc">
        <FiVolume2 />
      </button>
    )}
    {primaryButton}
    {inGame && (
      <button type="button" className="qc-icon" onClick={onEnd} title="Kết thúc">
        <FiX />
      </button>
    )}
    <button type="button" className="qc-icon" onClick={onFullscreen} title="Toàn màn hình">
      <FiMaximize />
    </button>
    <button type="button" className="qc-icon" onClick={onExitStage} title="Về bảng điều khiển">
      <FiSidebar />
    </button>
  </div>
);

type BarProps = {
  title: string;
  pin: string;
  ended: boolean;
  online: boolean;
  displays: number;
  activeCount: number;
  inGame: boolean;
  canStage: boolean;
  /** Bộ đề có nhạc nền thì hiện nút chỉnh âm lượng. */
  music: { prefs: MusicPrefs; onChange: (prefs: MusicPrefs) => void } | null;
  screen2: SecondScreen;
  onStageMode: () => void;
  onEnd: () => void;
  onLeave: (event: MouseEvent) => void;
};

export const HostBar = ({ title, pin, ended, online, displays, activeCount, inGame, canStage, music, screen2, onStageMode, onEnd, onLeave }: BarProps) => (
  <header className="qc-bar">
    <div className="qc-title">
      <b>{title}</b>
      <span>
        Mã phòng <b>{fmtPin(pin)}</b>
      </span>
    </div>
    {!ended && <span className={`qc-dot${online ? ' is-on' : ''}`} title={online ? 'Đã kết nối' : 'Đang nối lại…'} />}
    {!ended && (
      <span className={`qc-pill${displays ? ' is-ok' : ''}`}>
        <FiMonitor /> Màn chiếu: {displays ? 'đã kết nối' : 'chưa mở'}
      </span>
    )}
    <span className="qc-pill">
      <FiUsers /> {activeCount}
    </span>
    {music && !ended && <MusicControl prefs={music.prefs} onChange={music.onChange} />}
    <span className="qc-spacer" />
    {!ended && (
      <>
        <button type="button" className={`qc-btn${screen2.again ? ' is-hot' : ' is-ghost'}`} onClick={screen2.open}>
          <FiExternalLink /> {screen2.again ? 'Bấm lần nữa để mở màn chiếu' : displays ? 'Mở lại màn chiếu' : 'Mở màn chiếu'}
        </button>
        <button type="button" className="qc-btn is-ghost" onClick={onStageMode} disabled={!canStage} title="Không có màn hình thứ 2 (máy chiếu đang lặp lại màn hình này)">
          <FiMaximize /> Chiếu trên máy này
        </button>
      </>
    )}
    {inGame ? (
      <button type="button" className="qc-btn is-danger" onClick={onEnd}>
        Kết thúc
      </button>
    ) : (
      <Link className="qc-btn is-ghost" to="/do-kinh-thanh" onClick={onLeave}>
        Thoát
      </Link>
    )}
  </header>
);

/** Gợi ý mở màn chiếu khi phát hiện màn hình thứ 2, hoặc thông báo từ lần mở trước. */
export const HostScreenBanners = ({ screen2, displays, ended }: { screen2: SecondScreen; displays: number; ended: boolean }) => (
  <>
    {screen2.extended && !displays && !screen2.hint && !ended && (
      <div className="qc-banner">
        <FiMonitor /> Đã phát hiện màn hình thứ 2 (máy chiếu). Mở màn chiếu để mọi người thấy câu hỏi — màn hình này giữ bảng điều khiển.
        <button type="button" className="qc-btn is-hot" onClick={screen2.open}>
          {screen2.again ? 'Bấm lần nữa để mở' : 'Mở màn chiếu'}
        </button>
      </div>
    )}
    {screen2.hint && (
      <div className="qc-banner is-soft">
        {screen2.hint}
        <button type="button" className="qc-icon" onClick={screen2.clearHint} aria-label="Đóng">
          <FiX />
        </button>
      </div>
    )}
  </>
);

export const HostActBar = ({ primaryButton, showKey, ended }: { primaryButton: ReactNode; showKey: boolean; ended: boolean }) => (
  <div className="qc-actbar">
    {primaryButton}
    {showKey && <span className="qc-kbd">Phím cách / →</span>}
    {ended && (
      <>
        <Link className="qc-primary" to="/do-kinh-thanh">
          Về danh sách
        </Link>
        <span className="qc-note">Màn chiếu đang hiện bục vinh quang.</span>
      </>
    )}
  </div>
);
