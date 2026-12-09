// Nhạc & giao diện Đố Kinh Thánh: mặc định cho mọi bộ đề (quiz_settings) hoặc riêng từng bộ (quiz_sets.theme).
// Xem trước bằng chính màn chiếu (Stage) với dữ liệu mẫu. Áp dụng từ lần mở phòng tiếp theo.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft, FiImage, FiMusic, FiSave, FiTrash2, FiUpload } from 'react-icons/fi';
import { DEFAULT_ACCENT, MUSIC_SLOTS, quizApi, resultsOf, type QuizSet, type QuizTheme } from '../../api/quizApi';
import { imageUrl, storedPath, uploadAudio, uploadSiteImage } from '../../lib/images';
import { useDialog } from '../../components/DialogProvider';
import LoadingState from '../../components/LoadingState';
import Stage, { type StageView } from './Stage';
import './quiz.css';

const SWATCHES = ['#f5c77a', '#ffd166', '#ff9f80', '#f78fb3', '#c3a6ff', '#7cc6fe', '#7ee0c3', '#a8e06c'];
type Slot = (typeof MUSIC_SLOTS)[number]['key'];
type PreviewPhase = 'lobby' | 'reveal' | 'podium';

const SAMPLE_NAMES = ['Minh Anh', 'Gia Bảo', 'Thảo Vy', 'Hoàng Long', 'Ngọc Hân', 'Đức Huy', 'Khánh Linh', 'Quốc Bảo', 'Mai Phương', 'Tuấn Kiệt'];
const sampleView = (phase: PreviewPhase, theme: QuizTheme): StageView => ({
  phase: phase === 'podium' ? 'final' : phase,
  title: 'Đố Kinh Thánh — Chúa Nhật',
  total: 12,
  receivedAt: Date.now(),
  podium: phase === 'podium',
  names: SAMPLE_NAMES,
  answered: 8,
  theme,
  top: SAMPLE_NAMES.map((name, i) => ({ name, correct: 12 - Math.ceil(i / 2), time: 61_000 + i * 7_300, score: 11_800 - i * 640 })),
  q:
    phase === 'reveal'
      ? {
          index: 2,
          round: 0,
          roundTitle: 'Cựu Ước',
          type: 'choice',
          prompt: 'Ai đã đóng tàu theo lời Đức Chúa Trời?',
          options: ['Nô-ê', 'Môi-se', 'Áp-ra-ham', 'Đa-vít'],
          correct: 0,
          counts: [14, 3, 2, 1],
          scripture: 'Sáng Thế Ký 6:14',
          time: 20,
          points: 1000,
          remainingMs: 0,
        }
      : undefined,
});

export default function QuizThemeScreen() {
  const { notify, confirm } = useDialog();
  const [sets, setSets] = useState<QuizSet[]>([]);
  const [defaults, setDefaults] = useState<QuizTheme>({});
  const [target, setTarget] = useState<string>('default'); // 'default' | id bộ đề
  const [draft, setDraft] = useState<QuizTheme | null>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewPhase>('reveal');
  const bgInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    Promise.all([quizApi.listSets(), quizApi.getSettings()])
      .then(([list, settings]) => {
        setSets(list);
        setDefaults(settings);
        setDraft(settings);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, []);

  const set = sets.find((s) => s.id === target);
  const pick = (id: string) => {
    setTarget(id);
    setDraft(id === 'default' ? defaults : sets.find((s) => s.id === id)?.theme ?? null);
  };
  const theme = draft ?? defaults; // bộ đề chưa có giao diện riêng → xem trước bằng mặc định
  const update = (patch: Partial<QuizTheme>) => setDraft({ ...theme, ...patch });
  const results = resultsOf(theme);
  const setResults = (patch: Partial<typeof results>) => update({ results: { ...results, ...patch } });
  const view = useMemo(() => sampleView(preview, theme), [preview, theme]);

  const run = async (label: string, task: () => Promise<void>) => {
    try {
      setBusy(label);
      setError('');
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const uploadBg = (file: File) =>
    run('bg', async () => {
      const path = storedPath(await uploadSiteImage(file));
      if (!path) throw new Error('Không lấy được đường dẫn ảnh vừa tải.');
      update({ background: path, dim: theme.dim ?? 0.55 });
    });

  const uploadTrack = (slot: Slot, file: File) =>
    run(slot, async () => {
      const path = storedPath(await uploadAudio(file));
      if (!path) throw new Error('Không lấy được đường dẫn nhạc vừa tải.');
      update({ music: { ...theme.music, [slot]: path } });
    });

  const save = () =>
    run('save', async () => {
      if (target === 'default') {
        await quizApi.saveSettings(theme);
        setDefaults(theme);
      } else {
        await quizApi.saveSetTheme(target, theme);
        setSets((list) => list.map((s) => (s.id === target ? { ...s, theme } : s)));
      }
      notify('Đã lưu — áp dụng từ lần mở phòng tiếp theo.');
    });

  const useDefault = async () => {
    if (!set) return;
    const ok = await confirm({
      title: 'Dùng giao diện mặc định',
      message: `Bộ "${set.title}" sẽ bỏ giao diện riêng và dùng nhạc & giao diện mặc định.`,
      confirmLabel: 'Dùng mặc định',
    });
    if (!ok) return;
    run('reset', async () => {
      await quizApi.saveSetTheme(set.id, null);
      setSets((list) => list.map((s) => (s.id === set.id ? { ...s, theme: null } : s)));
      setDraft(null);
      notify('Bộ đề đã dùng lại giao diện mặc định.');
    });
  };

  if (loading) return <LoadingState label="Đang tải cài đặt…" />;

  const ownTheme = target === 'default' || draft !== null;
  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Nhạc &amp; giao diện</h2>
          <p className="page-sub">Màu, ảnh nền, nhạc nền và cách hiện kết quả trên màn chiếu. Áp dụng từ lần mở phòng tiếp theo.</p>
        </div>
        <Link className="btn btn-outline" to="/do-kinh-thanh">
          <FiArrowLeft /> Bộ đề
        </Link>
      </div>

      {error && <div className="form-error" style={{ marginBottom: 14 }}>{error}</div>}

      <div className="qt-layout">
        <div className="qt-form">
          <div className="card">
            <label className="field-label" htmlFor="qt-target">Áp dụng cho</label>
            <select id="qt-target" className="select" value={target} onChange={(e) => pick(e.target.value)}>
              <option value="default">Mặc định — mọi bộ đề</option>
              {sets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                  {s.theme ? ' (riêng)' : ''}
                </option>
              ))}
            </select>
            {set && (
              <p className="website-hint" style={{ marginTop: 8, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                {ownTheme ? 'Bộ đề này có giao diện riêng.' : 'Bộ đề này đang dùng giao diện mặc định.'}
                {ownTheme ? (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={useDefault} disabled={Boolean(busy)}>
                    Dùng lại mặc định
                  </button>
                ) : (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setDraft({ ...defaults })}>
                    Tạo giao diện riêng
                  </button>
                )}
              </p>
            )}
          </div>

          <fieldset className="qt-fields" disabled={!ownTheme}>
            <div className="card">
              <div className="card-title">Màu nhấn</div>
              <div className="qt-swatches">
                {SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`qt-swatch${(theme.accent ?? DEFAULT_ACCENT) === c ? ' is-on' : ''}`}
                    style={{ background: c }}
                    aria-label={`Màu ${c}`}
                    onClick={() => update({ accent: c })}
                  />
                ))}
                <label className="qt-swatch qt-custom" title="Chọn màu khác">
                  <input type="color" value={theme.accent ?? DEFAULT_ACCENT} onChange={(e) => update({ accent: e.target.value })} />
                </label>
              </div>
              <p className="website-hint">Dùng cho mã phòng, đồng hồ, tên hạng nhất… Nên chọn màu sáng vì nền màn chiếu tối.</p>
            </div>

            <div className="card">
              <div className="card-title">Ảnh nền</div>
              <input
                ref={bgInput}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadBg(file);
                  e.target.value = '';
                }}
              />
              {theme.background ? (
                <div className="qt-bg">
                  <img src={imageUrl(theme.background)} alt="Ảnh nền màn chiếu" />
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => bgInput.current?.click()} disabled={busy === 'bg'}>
                      <FiImage /> Đổi ảnh
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => update({ background: undefined, dim: undefined })}>
                      <FiTrash2 /> Bỏ ảnh nền
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => bgInput.current?.click()} disabled={busy === 'bg'}>
                  <FiUpload /> {busy === 'bg' ? 'Đang tải ảnh…' : 'Tải ảnh nền (ngang 16:9)'}
                </button>
              )}
              {theme.background && (
                <label className="qt-range">
                  <span>Độ tối phủ lên ảnh: {Math.round((theme.dim ?? 0.55) * 100)}%</span>
                  <input type="range" min={0.2} max={0.9} step={0.05} value={theme.dim ?? 0.55} onChange={(e) => update({ dim: Number(e.target.value) })} />
                </label>
              )}
            </div>

            <div className="card">
              <div className="card-title">Nhạc nền</div>
              <p className="website-hint" style={{ marginTop: 0 }}>
                Phát trên cửa sổ màn chiếu (lặp lại). Bảng điều khiển có nút tắt tiếng và chỉnh âm lượng. MP3/M4A/OGG, nên dưới 5MB.
              </p>
              {MUSIC_SLOTS.map((slot) => {
                const path = theme.music?.[slot.key];
                return (
                  <div key={slot.key} className="qt-track">
                    <div className="qt-track-head">
                      <FiMusic />
                      <div>
                        <strong>{slot.label}</strong>
                        <small>{slot.hint}</small>
                      </div>
                      <label className={`btn btn-outline btn-sm${busy === slot.key ? ' is-busy' : ''}`}>
                        <FiUpload /> {busy === slot.key ? 'Đang tải…' : path ? 'Đổi' : 'Chọn nhạc'}
                        <input
                          type="file"
                          hidden
                          accept=".mp3,.m4a,.ogg,.opus,audio/mpeg,audio/mp4,audio/ogg"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) uploadTrack(slot.key, file);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {path && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          aria-label={`Bỏ nhạc ${slot.label}`}
                          onClick={() => update({ music: { ...theme.music, [slot.key]: undefined } })}
                        >
                          <FiTrash2 />
                        </button>
                      )}
                    </div>
                    {path && <audio controls preload="none" src={imageUrl(path)} />}
                  </div>
                );
              })}
              <label className="qt-range">
                <span>Âm lượng: {Math.round((theme.music?.volume ?? 0.6) * 100)}%</span>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={theme.music?.volume ?? 0.6}
                  onChange={(e) => update({ music: { ...theme.music, volume: Number(e.target.value) } })}
                />
              </label>
            </div>

            <div className="card">
              <div className="card-title">Kết quả chung cuộc</div>
              <div className="field">
                <label className="field-label" htmlFor="qt-title">Tiêu đề</label>
                <input id="qt-title" className="input" maxLength={100} value={theme.results?.title ?? ''} placeholder="Kết quả chung cuộc" onChange={(e) => setResults({ title: e.target.value })} />
              </div>
              <label className="qt-check">
                <input type="checkbox" checked={results.showTime} onChange={(e) => setResults({ showTime: e.target.checked })} /> Hiện tổng thời gian trả lời
              </label>
              <label className="qt-check">
                <input type="checkbox" checked={results.showScore} onChange={(e) => setResults({ showScore: e.target.checked })} /> Hiện điểm
              </label>
              <div className="field" style={{ marginTop: 10 }}>
                <label className="field-label" htmlFor="qt-count">Số người hiện trên màn chiếu</label>
                <select id="qt-count" className="select" value={results.listCount} onChange={(e) => setResults({ listCount: Number(e.target.value) })}>
                  {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <option key={n} value={n}>
                      {n === 3 ? 'Chỉ top 3 (bục vinh quang)' : `Top ${n}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </fieldset>
        </div>

        <div className="qt-side">
          <div className="segmented" role="group" aria-label="Xem trước">
            {(
              [
                ['lobby', 'Phòng chờ'],
                ['reveal', 'Câu hỏi'],
                ['podium', 'Kết quả'],
              ] as const
            ).map(([key, label]) => (
              <button key={key} type="button" className={preview === key ? 'active' : undefined} onClick={() => setPreview(key)}>
                {label}
              </button>
            ))}
          </div>
          <div className="qs-screen qt-preview">
            <Stage key={preview} view={view} pin="123456" />
          </div>
          <button type="button" className="btn btn-primary" onClick={save} disabled={!ownTheme || Boolean(busy)}>
            <FiSave /> {busy === 'save' ? 'Đang lưu…' : target === 'default' ? 'Lưu mặc định' : 'Lưu cho bộ đề này'}
          </button>
        </div>
      </div>
    </div>
  );
}
