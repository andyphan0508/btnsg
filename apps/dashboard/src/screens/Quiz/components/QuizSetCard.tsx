import { FiEdit2, FiPlay, FiTrash2 } from 'react-icons/fi';
import type { QuizRound, QuizSet } from '../../../api/quizApi';

export const countQuestions = (rounds: QuizRound[]) => rounds.reduce((n, r) => n + r.questions.length, 0);
export const fmtDate = (iso: string) => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });

type Props = {
  set: QuizSet;
  /** id bộ đề đang mở phòng ('' = không có). */
  starting: string;
  onStart: () => void;
  onEdit: () => void;
  onRemove: () => void;
};

const QuizSetCard = ({ set, starting, onStart, onEdit, onRemove }: Props) => (
  <article className="card quiz-set">
    <div>
      <h3>{set.title}</h3>
      {set.description && <p>{set.description}</p>}
      <span className="quiz-meta">
        {set.rounds.length} vòng · {countQuestions(set.rounds)} câu · sửa {fmtDate(set.updatedAt)}
      </span>
    </div>
    <div className="quiz-set-actions">
      <button type="button" className="btn btn-primary" disabled={Boolean(starting)} onClick={onStart}>
        <FiPlay /> {starting === set.id ? 'Đang mở phòng…' : 'Bắt đầu chơi'}
      </button>
      <button type="button" className="btn btn-outline" onClick={onEdit}>
        <FiEdit2 /> Sửa
      </button>
      <button type="button" className="btn btn-ghost btn-icon" aria-label="Xoá bộ đề" title="Xoá bộ đề" onClick={onRemove}>
        <FiTrash2 />
      </button>
    </div>
  </article>
);

export default QuizSetCard;
