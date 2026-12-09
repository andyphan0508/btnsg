import { PROFILE_ROLE_HINTS, PROFILE_ROLE_LABELS, PROFILE_ROLES } from '@btnsg/shared';

export const AccountDemoNote = () => (
  <div
    style={{
      background: 'rgba(240, 193, 75, 0.16)',
      color: '#9a7415',
      borderRadius: 10,
      padding: '10px 14px',
      fontSize: '0.84rem',
      marginBottom: 16,
    }}
  >
    Đang chạy chế độ demo (chưa cấu hình Supabase) — tài khoản bên dưới chỉ là dữ liệu mẫu.
    Khi deploy với Supabase, tài khoản đăng ký mới sẽ hiện ở đây để duyệt.
  </div>
);

const AccountRoleNotes = () => (
  <div style={{ marginTop: 14, fontSize: '0.8rem', color: 'var(--ink-3)', lineHeight: 1.6 }}>
    Tài khoản bị thu hồi quyền không xem được dữ liệu cho đến khi Trưởng ban duyệt lại. Trưởng ban không tự đổi
    vai trò của chính mình được.
    <br />
    {PROFILE_ROLES.map((role) => (
      <span key={role} style={{ display: 'block' }}>
        <strong>{PROFILE_ROLE_LABELS[role]}:</strong> {PROFILE_ROLE_HINTS[role]}
      </span>
    ))}
  </div>
);

export default AccountRoleNotes;
