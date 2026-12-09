import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FiCheck } from 'react-icons/fi';
import type { Program } from '@btnsg/shared';

export type Counts = { contact_unread: number; news_draft: number; devotion_draft: number };

const Todo = ({ to, n, children, hot }: { to: string; n: ReactNode; children: ReactNode; hot?: boolean }) => (
  <Link to={to} className={`home-todo${hot ? ' is-hot' : ''}`}>
    <b>{n}</b>
    <span>{children}</span>
  </Link>
);

type Props = {
  counts: Counts | null | undefined;
  /** undefined = chưa đọc được, null = chưa có chương trình cho CN này. */
  program: Program | null | undefined;
  sundayLabel: string;
};

const HomeTodos = ({ counts: c, program, sundayLabel }: Props) => {
  const drafts = c ? c.news_draft + c.devotion_draft : 0;
  return (
    <section className="home-block">
      <h3 className="home-h">Việc đang chờ</h3>
      <div className="home-todos">
        <Todo to="/lien-he" n={c ? c.contact_unread : '–'} hot={!!c && c.contact_unread > 0}>
          {c && c.contact_unread === 0 ? 'Không có tin nhắn mới' : 'tin nhắn chưa trả lời'}
        </Todo>
        <Todo to={c && c.news_draft === 0 && c.devotion_draft > 0 ? '/tinh-nguyen-bai' : '/dang-bai'} n={c ? drafts : '–'}>
          {c && drafts === 0 ? 'Không có bài nháp' : 'bài nháp chưa đăng'}
        </Todo>
        {program === undefined ? (
          <Todo to="/chuong-trinh" n={sundayLabel}>
            Chương trình tuần
          </Todo>
        ) : program === null ? (
          <Todo to="/chuong-trinh/moi" n={sundayLabel} hot>
            chưa có chương trình · bấm để soạn
          </Todo>
        ) : (
          <Todo to={`/chuong-trinh/${program.id}`} n={sundayLabel} hot={!program.published}>
            {program.published ? (
              <>
                <FiCheck aria-hidden="true" /> chương trình đã công bố
              </>
            ) : (
              'chương trình còn là bản nháp'
            )}
          </Todo>
        )}
      </div>
    </section>
  );
};

export default HomeTodos;
