import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { FiUserPlus, FiUsers } from 'react-icons/fi';
import { PROFILE_ROLE_LABELS, type Profile } from '@btnsg/shared';
import { callLandingApi } from '../../api/pushApi';
import { profileApi } from '../../api/resourceApi';
import { useDialog } from '../../components/DialogProvider';
import { useAuth } from '../../auth/AuthContext';
import LoadingState from '../../components/LoadingState';
import Pagination from '../../components/Pagination';
import { usePagination } from '../../utils/usePagination';
import PageHeader from '../../components/PageHeader';
import FormError from '../../components/FormError';
import AccountCreateForm, { type AccountDraft } from './components/AccountCreateForm';
import AccountTable from './components/AccountTable';
import AccountRoleNotes, { AccountDemoNote } from './components/AccountNotes';

/** view: 'create' = Tạo tài khoản (/tai-khoan) · 'list' = Danh sách tài khoản (/tai-khoan/danh-sach). Chỉ Trưởng ban. */
const AccountsScreen = ({ view }: { view: 'create' | 'list' }) => {
  // 1. State
  const { profile: currentProfile, isDemo } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { prompt, notify } = useDialog();
  const [form, setForm] = useState<AccountDraft>({ fullName: '', email: '', password: '', role: 'linhvu' });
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
      <PageHeader
        eyebrow="Quản trị"
        title={view === 'create' ? 'Tạo tài khoản' : 'Danh sách tài khoản'}
        subtitle={view === 'create'
              ? 'Chỉ Trưởng ban tạo tài khoản — không có tự đăng ký. Mỗi ban chỉ thấy đúng phần việc của mình.'
              : `${profiles.length} tài khoản. Đổi ban, đặt lại mật khẩu hoặc thu hồi quyền ngay trong bảng.`}
        actions={
          view === 'create' ? (
           <Link className="btn btn-outline" to="/tai-khoan/danh-sach">
             <FiUsers /> Danh sách ({profiles.length})
           </Link>
        ) : (
           <Link className="btn btn-primary" to="/tai-khoan">
             <FiUserPlus /> Tạo tài khoản
           </Link>
        )
        }
      />

      {isDemo && <AccountDemoNote />}

      {view === 'create' && (
        <AccountCreateForm
          form={form}
          creating={creating}
          disabled={isDemo}
          error={createError}
          onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
          onSubmit={createAccount}
        />
      )}

      {view === 'list' && (
        <>
          <FormError message={error} style={{ marginBottom: 14 }} />
          <AccountTable
            profiles={pager.pageItems}
            currentId={currentProfile?.id}
            busyId={busyId}
            disabled={isDemo}
            onUpdate={updateProfile}
            onResetPassword={resetPassword}
          />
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

      <AccountRoleNotes />
    </div>
  );
};

export default AccountsScreen;
