import type { ReactNode } from 'react';

type PageHeaderProps = {
  title: ReactNode;
  /** Dòng nhỏ phía trên tiêu đề. */
  eyebrow?: ReactNode;
  /** Mô tả ngắn dưới tiêu đề. */
  subtitle?: ReactNode;
  /** Nút / thao tác bên phải. */
  actions?: ReactNode;
};

/** Đầu trang dashboard: tiêu đề + mô tả bên trái, nút thao tác bên phải. */
const PageHeader = ({ title, eyebrow, subtitle, actions }: PageHeaderProps) => (
  <div className="page-head">
    <div>
      {eyebrow && <span className="page-eyebrow">{eyebrow}</span>}
      <h2>{title}</h2>
      {subtitle && <p className="page-sub">{subtitle}</p>}
    </div>
    {actions}
  </div>
);

export default PageHeader;
