import { FiX } from 'react-icons/fi';

const HomeWelcome = ({ onHide }: { onHide: () => void }) => (
  <div className="home-welcome" role="note">
    <div>
      <b>Lần đầu dùng dashboard?</b>
      <ol>
        <li>
          Sau mỗi buổi nhóm: bấm <b>Đăng ảnh</b> hoặc <b>Viết tin tức</b> bên dưới.
        </li>
        <li>
          Muốn sửa chữ hay ảnh trên website: vào nhóm <b>Sửa trang web</b> ở menu, chọn đúng tên trang.
        </li>
        <li>
          Mỗi màn hình sửa đều có nút <b>Xem trên web</b> để kiểm tra lại sau khi lưu.
        </li>
      </ol>
    </div>
    <button type="button" className="btn btn-ghost btn-sm" onClick={onHide}>
      <FiX /> Đã hiểu, ẩn đi
    </button>
  </div>
);

export default HomeWelcome;
