import { FiKey } from 'react-icons/fi';
import { PROFILE_ROLE_LABELS, PROFILE_ROLES, type Profile, type ProfileRole } from '@btnsg/shared';
import { formatDate } from '../../../utils/format';

type Props = {
  profiles: Profile[];
  currentId: string | undefined;
  busyId: string | null;
  disabled: boolean;
  onUpdate: (profile: Profile, patch: Partial<Profile>) => void;
  onResetPassword: (profile: Profile) => void;
};

const AccountTable = ({ profiles, currentId, busyId, disabled, onUpdate, onResetPassword }: Props) => (
  <div className="table-wrap">
    <table className="data-table">
      <thead>
        <tr>
          <th>Họ tên</th>
          <th>Email</th>
          <th>Vai trò</th>
          <th>Trạng thái</th>
          <th>Tạo lúc</th>
          <th style={{ textAlign: 'right' }}>Thao tác</th>
        </tr>
      </thead>
      <tbody>
        {profiles.map((profile) => {
          const isSelf = profile.id === currentId;
          const isBusy = busyId === profile.id;
          return (
            <tr key={profile.id}>
              <td data-label="Họ tên">
                <span className="cell-strong">{profile.fullName}</span>
                {isSelf && <span className="badge badge-grey" style={{ marginLeft: 6 }}>Bạn</span>}
              </td>
              <td data-label="Email" className="cell-muted">{profile.email}</td>
              <td data-label="Vai trò">
                <select
                  className="select"
                  value={profile.role}
                  disabled={isSelf || isBusy || disabled}
                  onChange={(e) => onUpdate(profile, { role: e.target.value as ProfileRole })}
                >
                  {PROFILE_ROLES.map((role) => (
                    <option key={role} value={role}>{PROFILE_ROLE_LABELS[role]}</option>
                  ))}
                </select>
              </td>
              <td data-label="Trạng thái">
                {profile.approved ? (
                  <span className="badge badge-green">Đã duyệt</span>
                ) : (
                  <span className="badge badge-amber">Chờ duyệt</span>
                )}
              </td>
              <td data-label="Tạo lúc" className="cell-muted">{formatDate(profile.createdAt)}</td>
              <td>
                <div className="cell-actions">
                  {!isSelf && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      title="Đặt lại mật khẩu"
                      aria-label={`Đặt lại mật khẩu cho ${profile.fullName}`}
                      disabled={isBusy || disabled}
                      onClick={() => onResetPassword(profile)}
                    >
                      <FiKey />
                    </button>
                  )}
                  {!profile.approved ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={isBusy || disabled}
                      onClick={() => onUpdate(profile, { approved: true })}
                    >
                      {isBusy ? 'Đang lưu…' : 'Duyệt'}
                    </button>
                  ) : (
                    !isSelf && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={isBusy || disabled}
                        onClick={() => onUpdate(profile, { approved: false })}
                      >
                        Thu hồi quyền
                      </button>
                    )
                  )}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

export default AccountTable;
