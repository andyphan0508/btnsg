import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiArrowDown, FiArrowUp, FiAward, FiCheck, FiEdit2, FiPlay, FiPlus, FiTrash2, FiX } from 'react-icons/fi';
import {
  compactQuestion,
  emptyQuestion,
  isValidQuestion,
  quizApi,
  type QuizGame,
  type QuizQuestion,
  type QuizRound,
  type QuizSet,
} from '../../api/quizApi';
import { useDialog } from '../../ui/DialogProvider';
import EmptyState from '../../ui/EmptyState';
import LoadingState from '../../ui/LoadingState';
import Modal from '../../ui/Modal';
import './quiz.css';

type Draft = { id?: string; title: string; description: string; rounds: QuizRound[] };

const LETTERS = ['A', 'B', 'C', 'D'];
const TIMES = [10, 15, 20, 30, 45, 60, 90];
const POINTS = [
  { value: 1000, label: 'Thường (1000)' },
  { value: 2000, label: 'Gấp đôi (2000)' },
  { value: 0, label: 'Không tính điểm' },
];

const countQuestions = (rounds: QuizRound[]) => rounds.reduce((n, r) => n + r.questions.length, 0);
const padOptions = (q: QuizQuestion): QuizQuestion => ({ ...q, options: [...q.options, '', '', '', ''].slice(0, 4) });
const toDraft = (set: QuizSet): Draft => ({
  id: set.id,
  title: set.title,
  description: set.description,
  rounds: set.rounds.map((r) => ({ ...r, questions: r.questions.map(padOptions) })),
});
const newDraft = (): Draft => ({ title: '', description: '', rounds: [{ title: 'Vòng 1', questions: [emptyQuestion()] }] });
const fmtDate = (iso: string) => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });

const QuizScreen = () => {
  const navigate = useNavigate();
  const { confirm, notify } = useDialog();
  const [sets, setSets] = useState<QuizSet[]>([]);
  const [games, setGames] = useState<QuizGame[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftBase, setDraftBase] = useState('');
  const openDraft = (d: Draft) => {
    setDraft(d);
    setDraftBase(JSON.stringify(d));
  };
  const closeDraft = async () => {
    const dirty = JSON.stringify(draft) !== draftBase;
    if (dirty && !(await confirm({ title: 'Bỏ thay đổi?', message: 'Bộ đề có thay đổi chưa lưu.', confirmLabel: 'Bỏ thay đổi', danger: true }))) return;
    setDraft(null);
  };
  const [saving, setSaving] = useState(false);
  const [starting, setStarting] = useState('');
  const [viewGame, setViewGame] = useState<QuizGame | null>(null);

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [s, g] = await Promise.all([quizApi.listSets(), quizApi.listGames()]);
      setSets(s);
      setGames(g);
    } catch (error) {
      setLoadError((error as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const start = async (set: QuizSet) => {
    if (!countQuestions(set.rounds)) return notify('Bộ đề chưa có câu hỏi.', 'error');
    setStarting(set.id);
    try {
      const { pin } = await quizApi.createRoom(set);
      navigate(`/do-kinh-thanh/phong/${pin}`);
    } catch (error) {
      notify((error as Error).message, 'error');
    } finally {
      setStarting('');
    }
  };

  const save = async (andStart = false) => {
    if (!draft) return;
    if (!draft.title.trim()) return notify('Đặt tên cho bộ đề trước khi lưu.', 'error');
    const rounds = draft.rounds
      .map((r, i) => ({ title: r.title.trim() || `Vòng ${i + 1}`, questions: r.questions.filter(isValidQuestion).map(compactQuestion) }))
      .filter((r) => r.questions.length);
    const dropped = countQuestions(draft.rounds) - countQuestions(rounds);
    if (!rounds.length) return notify('Cần ít nhất 1 câu có đề và 2 lựa chọn (đáp án đúng không được trống).', 'error');
    if (dropped > 0) {
      const ok = await confirm({
        title: 'Có câu chưa hoàn chỉnh',
        message: `${dropped} câu thiếu đề, thiếu lựa chọn hoặc đáp án đúng đang để trống sẽ bị bỏ khi lưu. Tiếp tục?`,
        confirmLabel: 'Lưu, bỏ các câu đó',
      });
      if (!ok) return;
    }
    setSaving(true);
    try {
      const saved = await quizApi.saveSet({ ...draft, rounds });
      setSets((prev) => [saved, ...prev.filter((s) => s.id !== saved.id)]);
      setDraft(null);
      notify('Đã lưu bộ đề.', 'ok');
      if (andStart) await start(saved);
    } catch (error) {
      notify((error as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (set: QuizSet) => {
    const ok = await confirm({ title: 'Xoá bộ đề?', message: `Xoá "${set.title}". Kết quả các lần đã chơi vẫn giữ.`, confirmLabel: 'Xoá', danger: true });
    if (!ok) return;
    try {
      await quizApi.deleteSet(set.id);
      setSets((prev) => prev.filter((s) => s.id !== set.id));
    } catch (error) {
      notify((error as Error).message, 'error');
    }
  };

  const removeGame = async (game: QuizGame) => {
    const ok = await confirm({ title: 'Xoá kết quả?', message: `Xoá kết quả lần chơi "${game.setTitle}" (${fmtDate(game.endedAt)}).`, confirmLabel: 'Xoá', danger: true });
    if (!ok) return;
    try {
      await quizApi.deleteGame(game.id);
      setGames((prev) => prev.filter((g) => g.id !== game.id));
      setViewGame(null);
    } catch (error) {
      notify((error as Error).message, 'error');
    }
  };

  if (draft) return <SetEditor draft={draft} onChange={setDraft} saving={saving} onSave={save} onCancel={closeDraft} />;

  return (
    <div className="screen">
      <div className="page-head">
        <div>
          <h2 className="page-title">Đố Kinh Thánh</h2>
          <p className="page-sub">
            Soạn bộ câu hỏi, bấm <b>Bắt đầu chơi</b> rồi chiếu màn hình phòng lên: mọi người quét mã QR hoặc vào web, nhập mã phòng
            và trả lời trên điện thoại (4G hay wifi đều được).
          </p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-primary" onClick={() => openDraft(newDraft())}>
            <FiPlus /> Tạo bộ đề
          </button>
        </div>
      </div>

      {loading && <LoadingState label="Đang tải bộ đề…" />}
      {!loading && loadError && (
        <div className="empty">
          <strong>Không tải được dữ liệu</strong>
          <span>{loadError}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={load}>
            Thử lại
          </button>
        </div>
      )}

      {!loading && !loadError && (
        <>
          {sets.length === 0 ? (
            <EmptyState icon={<FiAward />} title="Chưa có bộ đề nào" hint="Bấm “Tạo bộ đề” để soạn câu hỏi đầu tiên." />
          ) : (
            <div className="quiz-sets">
              {sets.map((set) => (
                <article key={set.id} className="card quiz-set">
                  <div>
                    <h3>{set.title}</h3>
                    {set.description && <p>{set.description}</p>}
                    <span className="quiz-meta">
                      {set.rounds.length} vòng · {countQuestions(set.rounds)} câu · sửa {fmtDate(set.updatedAt)}
                    </span>
                  </div>
                  <div className="quiz-set-actions">
                    <button type="button" className="btn btn-primary" disabled={Boolean(starting)} onClick={() => start(set)}>
                      <FiPlay /> {starting === set.id ? 'Đang mở phòng…' : 'Bắt đầu chơi'}
                    </button>
                    <button type="button" className="btn btn-outline" onClick={() => openDraft(toDraft(set))}>
                      <FiEdit2 /> Sửa
                    </button>
                    <button type="button" className="btn btn-ghost btn-icon" aria-label="Xoá bộ đề" title="Xoá bộ đề" onClick={() => remove(set)}>
                      <FiTrash2 />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          <h3 className="quiz-section-title">Các lần chơi gần đây</h3>
          {games.length === 0 ? (
            <p className="page-sub">Chơi xong, kết quả tự lưu ở đây.</p>
          ) : (
            <div className="card quiz-games">
              {games.map((g) => (
                <button key={g.id} type="button" className="quiz-game-row" onClick={() => setViewGame(g)}>
                  <span>
                    <b>{g.setTitle}</b>
                    <small>{fmtDate(g.endedAt)} · {g.players} người chơi</small>
                  </span>
                  {g.results.leaderboard?.[0] && (
                    <span className="badge badge-amber">
                      <FiAward /> {g.results.leaderboard[0].name}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      <Modal
        title={viewGame ? `${viewGame.setTitle} — ${fmtDate(viewGame.endedAt)}` : ''}
        isOpen={Boolean(viewGame)}
        onClose={() => setViewGame(null)}
        size="lg"
        footer={
          viewGame && (
            <button type="button" className="btn btn-danger" onClick={() => removeGame(viewGame)}>
              <FiTrash2 /> Xoá kết quả
            </button>
          )
        }
      >
        {viewGame && <GameResults game={viewGame} />}
      </Modal>
    </div>
  );
};

function GameResults({ game }: { game: QuizGame }) {
  const board = game.results.leaderboard ?? [];
  const questions = game.results.questions ?? [];
  return (
    <div className="quiz-results">
      <table className="quiz-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Tên</th>
            <th>Đúng</th>
            <th>Điểm</th>
          </tr>
        </thead>
        <tbody>
          {board.map((p, i) => (
            <tr key={`${p.name}-${i}`}>
              <td>{i + 1}</td>
              <td>{p.name}</td>
              <td>
                {p.correct}/{questions.length}
              </td>
              <td>{p.score.toLocaleString('vi-VN')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {questions.length > 0 && (
        <>
          <h4>Từng câu</h4>
          <ol className="quiz-q-stats">
            {questions.map((q, i) => {
              const total = q.counts.reduce((a, b) => a + b, 0);
              return (
                <li key={i}>
                  <span>{q.prompt}</span>
                  <small>
                    Đáp án: {q.options[q.correct]} · {total ? Math.round((100 * q.counts[q.correct]) / total) : 0}% trả lời đúng
                  </small>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}

type EditorProps = {
  draft: Draft;
  onChange: (d: Draft) => void;
  saving: boolean;
  onSave: (andStart?: boolean) => void;
  onCancel: () => void;
};

function SetEditor({ draft, onChange, saving, onSave, onCancel }: EditorProps) {
  const setRound = (ri: number, round: QuizRound) => onChange({ ...draft, rounds: draft.rounds.map((r, i) => (i === ri ? round : r)) });
  const setQuestion = (ri: number, qi: number, patch: Partial<QuizQuestion>) =>
    setRound(ri, { ...draft.rounds[ri], questions: draft.rounds[ri].questions.map((q, i) => (i === qi ? { ...q, ...patch } : q)) });
  const moveQuestion = (ri: number, qi: number, step: number) => {
    const qs = [...draft.rounds[ri].questions];
    const to = qi + step;
    if (to < 0 || to >= qs.length) return;
    [qs[qi], qs[to]] = [qs[to], qs[qi]];
    setRound(ri, { ...draft.rounds[ri], questions: qs });
  };
  let number = 0;

  return (
    <div className="screen quiz-editor">
      <div className="page-head">
        <div>
          <h2 className="page-title">{draft.id ? 'Sửa bộ đề' : 'Bộ đề mới'}</h2>
          <p className="page-sub">Mỗi câu 2–4 lựa chọn, bấm vào chữ cái để chọn đáp án đúng. Trả lời đúng càng nhanh càng nhiều điểm.</p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            <FiX /> Đóng
          </button>
        </div>
      </div>

      <div className="card quiz-head-card">
        <label className="field">
          <span className="field-label">Tên bộ đề</span>
          <input className="input" value={draft.title} maxLength={200} placeholder="VD: Đố vui Giáng Sinh 2026" onChange={(e) => onChange({ ...draft, title: e.target.value })} />
        </label>
        <label className="field">
          <span className="field-label">Ghi chú (không hiện cho người chơi)</span>
          <input className="input" value={draft.description} onChange={(e) => onChange({ ...draft, description: e.target.value })} />
        </label>
      </div>

      {draft.rounds.map((round, ri) => (
        <section key={ri} className="quiz-round">
          <div className="quiz-round-head">
            <input
              className="input quiz-round-title"
              value={round.title}
              placeholder={`Vòng ${ri + 1}`}
              aria-label={`Tên vòng ${ri + 1}`}
              onChange={(e) => setRound(ri, { ...round, title: e.target.value })}
            />
            {draft.rounds.length > 1 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange({ ...draft, rounds: draft.rounds.filter((_, i) => i !== ri) })}>
                <FiTrash2 /> Xoá vòng
              </button>
            )}
          </div>

          {round.questions.map((q, qi) => {
            number++;
            return (
              <div key={qi} className={`card quiz-q${isValidQuestion(q) ? '' : ' is-incomplete'}`}>
                <div className="quiz-q-head">
                  <b>Câu {number}</b>
                  <span className="quiz-q-tools">
                    <button type="button" className="btn btn-ghost btn-icon" aria-label="Đưa lên" disabled={qi === 0} onClick={() => moveQuestion(ri, qi, -1)}>
                      <FiArrowUp />
                    </button>
                    <button type="button" className="btn btn-ghost btn-icon" aria-label="Đưa xuống" disabled={qi === round.questions.length - 1} onClick={() => moveQuestion(ri, qi, 1)}>
                      <FiArrowDown />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      aria-label="Xoá câu"
                      onClick={() => setRound(ri, { ...round, questions: round.questions.filter((_, i) => i !== qi) })}
                    >
                      <FiTrash2 />
                    </button>
                  </span>
                </div>
                <textarea
                  className="textarea"
                  rows={2}
                  maxLength={500}
                  placeholder="Câu hỏi, VD: Ai là người đóng tàu?"
                  value={q.prompt}
                  onChange={(e) => setQuestion(ri, qi, { prompt: e.target.value })}
                />
                <div className="quiz-options">
                  {q.options.map((opt, oi) => (
                    <div key={oi} className={`quiz-option opt-${oi}${q.correct === oi ? ' is-correct' : ''}`}>
                      <button
                        type="button"
                        className="quiz-letter"
                        aria-pressed={q.correct === oi}
                        title="Chọn làm đáp án đúng"
                        onClick={() => setQuestion(ri, qi, { correct: oi })}
                      >
                        {q.correct === oi ? <FiCheck /> : LETTERS[oi]}
                      </button>
                      <input
                        className="input"
                        value={opt}
                        maxLength={200}
                        placeholder={oi < 2 ? `Lựa chọn ${LETTERS[oi]}` : `Lựa chọn ${LETTERS[oi]} (không bắt buộc)`}
                        onChange={(e) => setQuestion(ri, qi, { options: q.options.map((o, i) => (i === oi ? e.target.value : o)) })}
                      />
                    </div>
                  ))}
                </div>
                <div className="quiz-q-meta">
                  <label className="field">
                    <span className="field-label">Thời gian</span>
                    <select className="select" value={q.time} onChange={(e) => setQuestion(ri, qi, { time: Number(e.target.value) })}>
                      {TIMES.map((t) => (
                        <option key={t} value={t}>
                          {t} giây
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">Điểm</span>
                    <select className="select" value={q.points} onChange={(e) => setQuestion(ri, qi, { points: Number(e.target.value) })}>
                      {POINTS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field quiz-scripture">
                    <span className="field-label">Câu Kinh Thánh (hiện khi công bố đáp án)</span>
                    <input className="input" maxLength={200} placeholder="VD: Sáng Thế Ký 6:14" value={q.scripture} onChange={(e) => setQuestion(ri, qi, { scripture: e.target.value })} />
                  </label>
                </div>
              </div>
            );
          })}

          <button
            type="button"
            className="btn btn-outline quiz-add"
            onClick={() => setRound(ri, { ...round, questions: [...round.questions, { ...emptyQuestion(), time: round.questions.at(-1)?.time ?? 20 }] })}
          >
            <FiPlus /> Thêm câu
          </button>
        </section>
      ))}

      <button
        type="button"
        className="btn btn-ghost quiz-add"
        onClick={() => onChange({ ...draft, rounds: [...draft.rounds, { title: `Vòng ${draft.rounds.length + 1}`, questions: [emptyQuestion()] }] })}
      >
        <FiPlus /> Thêm vòng
      </button>

      <div className="sticky-actions">
        <span className="save-state">{countQuestions(draft.rounds)} câu · {draft.rounds.length} vòng</span>
        <button type="button" className="btn btn-ghost" disabled={saving} onClick={onCancel}>
          Huỷ
        </button>
        <button type="button" className="btn btn-outline" disabled={saving} onClick={() => onSave(false)}>
          {saving ? 'Đang lưu…' : 'Lưu'}
        </button>
        <button type="button" className="btn btn-primary" disabled={saving} onClick={() => onSave(true)}>
          <FiPlay /> Lưu & bắt đầu chơi
        </button>
      </div>
    </div>
  );
}

export default QuizScreen;
