import { FiExternalLink } from 'react-icons/fi';
import { LANDING_URL } from '../api/siteContentApi';

/** Nút "Xem trên web" — cùng chữ, cùng chỗ (góc phải đầu trang) ở mọi màn hình sửa nội dung. */
const ViewOnWeb = ({ path, label = 'Xem trên web' }: { path: string; label?: string }) => (
  <a href={`${LANDING_URL}${path}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
    <FiExternalLink /> {label}
  </a>
);

export default ViewOnWeb;
