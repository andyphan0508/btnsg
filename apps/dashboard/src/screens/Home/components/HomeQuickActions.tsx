import { Link } from 'react-router-dom';
import type { IconType } from 'react-icons';
import { FiBookOpen, FiFeather, FiFileText, FiImage, FiMusic, FiSend, FiVideo } from 'react-icons/fi';

const ACTIONS: { label: string; to: string; icon: IconType; compose?: boolean }[] = [
  { label: 'Viết tin tức', to: '/dang-bai', icon: FiFileText, compose: true },
  { label: 'Đăng ảnh', to: '/khoanh-khac', icon: FiImage, compose: true },
  { label: 'Thêm bài giảng', to: '/so-ghi-chep', icon: FiBookOpen, compose: true },
  { label: 'Bài tĩnh nguyện', to: '/tinh-nguyen-bai', icon: FiFeather, compose: true },
  { label: 'Đăng video', to: '/video', icon: FiVideo, compose: true },
  { label: 'Gửi thông báo', to: '/thong-bao-day', icon: FiSend },
];

const HomeQuickActions = () => (
  <section className="home-block">
    <h3 className="home-h">Đăng nhanh</h3>
    <div className="home-actions">
      {ACTIONS.map((a, i) => (
        <Link
          key={a.to}
          to={a.to}
          state={a.compose ? { compose: true } : undefined}
          className={`home-action${i === 0 ? ' is-primary' : ''}`}
        >
          <a.icon aria-hidden="true" />
          {a.label}
        </Link>
      ))}
      <Link to="/chuong-trinh/moi" className="home-action">
        <FiMusic aria-hidden="true" />
        Soạn chương trình
      </Link>
    </div>
  </section>
);

export default HomeQuickActions;
