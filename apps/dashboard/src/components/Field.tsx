import type { CSSProperties, ReactNode } from 'react';

type FieldProps = {
  label: ReactNode;
  /** id của ô nhập để bấm nhãn là vào ô. */
  htmlFor?: string;
  /** Chiếm cả 2 cột trong .form-grid. */
  wide?: boolean;
  style?: CSSProperties;
  children: ReactNode;
};

/** Một ô trong form: nhãn + ô nhập (và gợi ý nếu có). */
const Field = ({ label, htmlFor, wide, style, children }: FieldProps) => (
  <div className={wide ? 'field span-2' : 'field'} style={style}>
    <label className="field-label" htmlFor={htmlFor}>{label}</label>
    {children}
  </div>
);

export default Field;
