import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiAward, FiEdit2, FiPlay, FiPlus, FiSliders, FiTrash2 } from 'react-icons/fi';
import { compactQuestion, emptyQuestion, expandQuestion, isValidQuestion, quizApi, type QuizGame, type QuizRound, type QuizSet } from '../../api/quizApi';
import SetEditor, { type Draft } from './Editor';
import { fmtTime } from './useRoom';
import { useDialog } from '../../components/DialogProvider';
import EmptyState from '../../components/EmptyState';
import LoadingState from '../../components/LoadingState';
import Modal from '../../components/Modal';
import './quiz.css';
import Card from '../../components/Card';

const countQuestions = (rounds: QuizRound[]) => rounds.reduce((n, r) => n + r.questions.length, 0);
const toDraft = (set: QuizSet): Draft => ({
  id: set.id,
  title: set.title,
  description: set.description,
  rounds: set.rounds.map((r) => ({ ...r, questions: r.questions.map(expandQuestion) })),
});
const newDraft = (): Draft => ({ title: '', description: '', rounds: [{ title: 'Vòng 1', questions: [emptyQuestion()] }] });
const fmtDate = (iso: string) => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });

/** view: 'sets' = Bộ đề & mở phòng · 'results' = Kết quả các lần chơi. */
const QuizScreen = ({ view }: { view: 'sets' | 'results' }) => {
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
    if (!rounds.length) return notify('Chưa có câu nào đủ nội dung và đáp án.', 'error');
    if (dropped > 0) {
      const ok = await confirm({
        title: 'Có câu chưa hoàn chỉnh',
        message: `${dropped} câu chưa đủ nội dung hoặc đáp án (câu có viền vàng) sẽ bị bỏ khi lưu. Tiếp tục?`,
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
          <h2 className="page-title">{view === 'sets' ? 'Đố Kinh Thánh' : 'Kết quả các lần chơi'}</h2>
          <p className="page-sub">
            {view === 'sets' ? (
              <>
                Soạn bộ câu hỏi, bấm <b>Bắt đầu chơi</b> rồi chiếu màn hình phòng lên: mọi người quét mã QR hoặc vào web, nhập mã
                phòng và trả lời trên điện thoại (4G hay wifi đều được).
              </>
            ) : (
              <>Chơi xong, kết quả tự lưu ở đây. Bấm một lần chơi để xem bảng xếp hạng và từng câu.</>
            )}
          </p>
        </div>
        {view === 'sets' && (
          <div className="head-actions">
            <Link className="btn btn-outline" to="/do-kinh-thanh/giao-dien">
              <FiSliders /> Nhạc &amp; giao diện
            </Link>
            <button type="button" className="btn btn-primary" onClick={() => openDraft(newDraft())}>
              <FiPlus /> Tạo bộ đề
            </button>
          </div>
        )}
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
          {view === 'sets' && (sets.length === 0 ? (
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
          ))}

          {view === 'sets' && games.length > 0 && (
            <p className="page-sub quiz-section-title">
              Lần chơi gần nhất: <b>{games[0].setTitle}</b> ({fmtDate(games[0].endedAt)}) — <Link to="/do-kinh-thanh/ket-qua">xem kết quả</Link>
            </p>
          )}
          {view === 'results' && (games.length === 0 ? (
            <EmptyState icon={<FiAward />} title="Chưa có lần chơi nào" hint="Chơi xong một phòng, kết quả tự lưu ở đây." />
          ) : (
            <Card className="quiz-games">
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
            </Card>
          ))}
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
  const hasTime = board.some((p) => p.time != null);
  return (
    <div className="quiz-results">
      <table className="quiz-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Tên</th>
            <th>Đúng</th>
            {hasTime && <th>Thời gian</th>}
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
              {hasTime && <td>{p.time != null ? fmtTime(p.time) : ''}</td>}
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
              // Kết quả lưu trước khi có nhiều dạng câu: chỉ có counts + correct.
              const answered = q.answered ?? (q.counts ?? []).reduce((a, b) => a + b, 0);
              const right = q.right ?? q.counts?.[q.correct ?? 0] ?? 0;
              const answer = q.answer ?? q.options?.[q.correct ?? 0] ?? '';
              return (
                <li key={i}>
                  <span>{q.prompt || answer}</span>
                  <small>
                    Đáp án: {answer} · {answered ? Math.round((100 * right) / answered) : 0}% trả lời đúng
                    {q.partial ? ` · ${q.partial} người đúng một phần` : ''}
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

export default QuizScreen;
