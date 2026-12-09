import type { ReactNode } from 'react';

/** Ô số liệu trong lưới bento của Thống kê / Lượt xem: tiêu đề + (badge) + nội dung. */
const StatCard = ({ title, aside, className = '', children }: { title: ReactNode; aside?: ReactNode; className?: string; children: ReactNode }) => (
  <section className={`card stx-card ${className}`}>
    <h3 className="stx-card-title">
      {title}
      {aside && <> {aside}</>}
    </h3>
    {children}
  </section>
);

export default StatCard;
