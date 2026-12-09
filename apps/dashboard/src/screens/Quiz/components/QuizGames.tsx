import { FiAward } from 'react-icons/fi';
import type { QuizGame } from '../../../api/quizApi';
import Card from '../../../components/Card';
import { fmtTime } from '../useRoom';
import { fmtDate } from './QuizSetCard';

export const QuizLoadError = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div className="empty">
    <strong>Không tải được dữ liệu</strong>
    <span>{message}</span>
    <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
      Thử lại
    </button>
  </div>
);

export const QuizGameList = ({ games, onOpen }: { games: QuizGame[]; onOpen: (game: QuizGame) => void }) => (
  <Card className="quiz-games">
    {games.map((g) => (
      <button key={g.id} type="button" className="quiz-game-row" onClick={() => onOpen(g)}>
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
);

/** Bảng xếp hạng + thống kê từng câu của một lần chơi. */
export const QuizGameResults = ({ game }: { game: QuizGame }) => {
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
};
