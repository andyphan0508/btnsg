import type { CSSProperties, ReactNode } from 'react';

type CardProps = {
  /** Tiêu đề nhỏ đầu thẻ. */
  title?: ReactNode;
  /** Lớp thêm sau "card" (vd card-hover). */
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
};

/** Khối nội dung nền trắng bo góc. */
const Card = ({ title, className, style, children }: CardProps) => (
  <div className={className ? `card ${className}` : 'card'} style={style}>
    {title && <div className="card-title">{title}</div>}
    {children}
  </div>
);

export default Card;
