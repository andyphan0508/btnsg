import { NavLink } from 'react-router-dom';

/** Hai (vài) màn hình chung một mục menu — chuyển qua lại bằng nút gạt ở đầu trang. */
const SubNav = ({ items }: { items: { to: string; label: string }[] }) => (
  <nav className="segmented subnav" aria-label="Chuyển màn hình">
    {items.map((item) => (
      <NavLink key={item.to} to={item.to} className={({ isActive }) => (isActive ? 'active' : undefined)}>
        {item.label}
      </NavLink>
    ))}
  </nav>
);

export const STATS_SUBNAV = [
  { to: '/truy-cap', label: 'Lượt xem' },
  { to: '/tong-quan', label: 'Dung lượng & dọn kho' },
];

export const ACTIVITY_SUBNAV = [
  { to: '/trinh-dieu-chinh/sinh-hoat', label: 'Thẻ sinh hoạt (trang chủ)' },
  { to: '/trang-hoat-dong', label: 'Trang riêng từng hoạt động' },
];

export default SubNav;
