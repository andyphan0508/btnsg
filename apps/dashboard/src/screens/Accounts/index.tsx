import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { FiKey, FiUserPlus, FiUsers } from 'react-icons/fi';
import { PROFILE_ROLE_HINTS, PROFILE_ROLE_LABELS, PROFILE_ROLES, type Profile, type ProfileRole } from '@btnsg/shared';
import { callLandingApi } from '../../api/pushApi';
import { profileApi } from '../../api/resourceApi';
import { useDialog } from '../../components/DialogProvider';
import { useAuth } from '../../auth/AuthContext';
import LoadingState from '../../components/LoadingState';
import Pagination from '../../components/Pagination';
import { usePagination } from '../../utils/usePagination';
import { formatDate } from '../../utils/format';

/** view: 'create' = Tạo tài khoản (/tai-khoan) · 'list' = Danh sách tài khoản (/tai-khoan/danh-sach). Chỉ Trưởng ban. */
const AccountsScreen = ({ view }: { view: 'create' | 'list' }) => {
  // 1. State
  const { profile: currentProfile, isDemo } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { prompt, notify } = useDialog();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', role: 'linhvu' as ProfileRole });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const pager = usePagination(profiles, 10);

  const createAccount = async (event: FormEvent) => {
    event.preventDefault();
    try {
      setCreating(true);
      setCreateError(null);
      await callLandingApi('/api/admin-users', { action: 'create', ...form });
      notify(`Đã tạo tài khoản ${form.email} (${PROFILE_ROLE_LABELS[form.role]}). Gửi email + mật khẩu tạm cho người dùng.`);
      setForm({ fullName: '', email: '', password: '', role: form.role });
      await fetchProfiles();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreating(false);
    }
  };

  const resetPassword = async (profile: Profile) => {
    const password = await prompt({
      title: 'Đặt lại mật khẩu',
      message: `Mật khẩu mới cho ${profile.fullName} (${profile.email}). Gửi riêng cho người dùng sau khi lưu.`,
      label: 'Mật khẩu tạm (ít nhất 8 ký tự)',
      confirmLabel: 'Đặt mật khẩu',
    });
    if (!password) return;
    try {
      setBusyId(profile.id);
      setError(null);
      await callLandingApi('/api/admin-users', { action: 'password', userId: profile.id, password });
      notify('Đã đặt lại mật khẩu.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  // 2. API calls
  const fetchProfiles = async (): Promise<void> => {
    try {
      setIsLoading(true);
      setError(null);
      setProfiles(await profileApi.getList());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoading(false);
    }
  };

  const updateProfile = async (profile: Profile, patch: Partial<Profile>): Promise<void> => {
    try {
      setBusyId(profile.id);
      setError(null);
      await profileApi.update(profile.id, patch);
      await fetchProfiles();
      notify(
        patch.role
          ? `${profile.fullName}: đổi vai trò thành ${PROFILE_ROLE_LABELS[patch.role]}.`
          : patch.approved
            ? `Đã duyệt ${profile.fullName}.`
            : `Đã thu hồi quyền của ${profile.fullName}.`,
      );
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      setError(text);
      notify(text, 'error');
    } finally {
      setBusyId(null);
    }
  };

  // 3. Effects
  useEffect(() => {
    fetchProfiles();
  }, []);

  // 4. Render
  if (isLoading) return <LoadingState />;

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Quản trị</span>
          <h2>{view === 'create' ? 'Tạo tài khoản' : 'Danh sách tài khoản'}</h2>
          <p className="page-sub">
            {view === 'create'
              ? 'Chỉ Trưởng ban tạo tài khoản — không có tự đăng ký. Mỗi ban chỉ thấy đúng phần việc của mình.'
              : `${profiles.length} tài khoản. Đổi ban, đặt lại mật khẩu hoặc thu hồi quyền ngay trong bảng.`}
          </p>
        </div>
        {view === 'create' ? (
          <Link className="btn btn-outline" to="/tai-khoan/danh-sach">
            <FiUsers /> Danh sách ({profiles.length})
          </Link>
        ) : (
          <Link className="btn btn-primary" to="/tai-khoan">
            <FiUserPlus /> Tạo tài khoản
          </Link>
        )}
      </div>

      {isDemo && (
        <div style={styles.demoNote}>
          Đang chạy chế độ demo (chưa cấu hình Supabase) — tài khoản bên dưới chỉ là dữ liệu mẫu.
          Khi deploy với Supabase, tài khoản đăng ký mới sẽ hiện ở đây để duyệt.
        </div>
      )}

      {view === 'create' && (
      <form className="card" style={{ marginBottom: 18 }} onSubmit={createAccount}>
        <div className="card-title">
          <FiUserPlus /> Tạo tài khoản
        </div>
        <div className="form-grid">
          <div className="field">
            <label className="field-label" htmlFor="acc-name">Họ tên</label>
            <input id="acc-name" className="input" required value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="acc-email">Email đăng nhập</label>
            <input id="acc-email" className="input" type="email" required autoComplete="off" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="acc-pass">Mật khẩu tạm</label>
            <input id="acc-pass" className="input" type="text" required minLength={8} autoComplete="new-password"
              placeholder="Ít nhất 8 ký tự" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="acc-role">Ban / vai trò</label>
            <select id="acc-role" className="select" value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as ProfileRole })}>
              {PROFILE_ROLES.map((role) => (
                <option key={role} value={role}>{PROFILE_ROLE_LABELS[role]}</option>
              ))}
            </select>
            <p className="website-hint" style={{ marginTop: 6 }}>{PROFILE_ROLE_HINTS[form.role]}</p>
          </div>
        </div>
        {createError && <div className="form-error" style={{ marginTop: 10 }}>{createError}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
          <button type="submit" className="btn btn-primary" disabled={creating || isDemo}>
            <FiUserPlus /> {creating ? 'Đang tạo…' : 'Tạo tài khoản'}
          </button>
        </div>
      </form>
      )}

      {view === 'list' && (
      <>
      {error && <div className="form-error" style={{ marginBottom: 14 }}>{error}</div>}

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
            {pager.pageItems.map((profile) => {
              const isSelf = profile.id === currentProfile?.id;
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
                      disabled={isSelf || isBusy || isDemo}
                      onChange={(e) => updateProfile(profile, { role: e.target.value as ProfileRole })}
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
                          disabled={isBusy || isDemo}
                          onClick={() => resetPassword(profile)}
                        >
                          <FiKey />
                        </button>
                      )}
                      {!profile.approved ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={isBusy || isDemo}
                          onClick={() => updateProfile(profile, { approved: true })}
                        >
                          {isBusy ? 'Đang lưu…' : 'Duyệt'}
                        </button>
                      ) : (
                        !isSelf && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={isBusy || isDemo}
                            onClick={() => updateProfile(profile, { approved: false })}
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
      <Pagination
        page={pager.page}
        totalPages={pager.totalPages}
        pageSize={pager.pageSize}
        total={pager.total}
        unit="tài khoản"
        onPageChange={pager.setPage}
        onPageSizeChange={pager.setPageSize}
      />
      </>
      )}

      <div style={styles.note}>
        Tài khoản bị thu hồi quyền không xem được dữ liệu cho đến khi Trưởng ban duyệt lại. Trưởng ban không tự đổi
        vai trò của chính mình được.
        <br />
        {PROFILE_ROLES.map((role) => (
          <span key={role} style={{ display: 'block' }}>
            <strong>{PROFILE_ROLE_LABELS[role]}:</strong> {PROFILE_ROLE_HINTS[role]}
          </span>
        ))}
      </div>
    </div>
  );
};

export default AccountsScreen;

const styles = {
  demoNote: {
    background: 'rgba(240, 193, 75, 0.16)',
    color: '#9a7415',
    borderRadius: 10,
    padding: '10px 14px',
    fontSize: '0.84rem',
    marginBottom: 16,
  },
  note: { marginTop: 14, fontSize: '0.8rem', color: 'var(--ink-3)', lineHeight: 1.6 },
};
