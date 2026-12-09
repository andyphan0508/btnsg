import type { CSSProperties, ReactNode } from 'react';

/** Dòng báo lỗi đỏ dưới form; không có lỗi thì không hiện gì. */
const FormError = ({ message, style }: { message?: ReactNode; style?: CSSProperties }) =>
  message ? (
    <div className="form-error" style={style}>
      {message}
    </div>
  ) : null;

export default FormError;
