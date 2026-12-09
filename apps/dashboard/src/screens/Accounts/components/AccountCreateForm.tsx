import type { FormEvent } from 'react';
import { FiUserPlus } from 'react-icons/fi';
import { PROFILE_ROLE_HINTS, PROFILE_ROLE_LABELS, PROFILE_ROLES, type ProfileRole } from '@btnsg/shared';
import Field from '../../../components/Field';
import FormError from '../../../components/FormError';

export type AccountDraft = { fullName: string; email: string; password: string; role: ProfileRole };

type Props = {
  form: AccountDraft;
  creating: boolean;
  disabled: boolean;
  error: string | null;
  onChange: (patch: Partial<AccountDraft>) => void;
  onSubmit: (event: FormEvent) => void;
};

const AccountCreateForm = ({ form, creating, disabled, error, onChange, onSubmit }: Props) => (
  <form className="card" style={{ marginBottom: 18 }} onSubmit={onSubmit}>
    <div className="card-title">
      <FiUserPlus /> Tạo tài khoản
    </div>
    <div className="form-grid">
      <Field label="Họ tên" htmlFor="acc-name">
        <input id="acc-name" className="input" required value={form.fullName}
          onChange={(e) => onChange({ fullName: e.target.value })} />
      </Field>
      <Field label="Email đăng nhập" htmlFor="acc-email">
        <input id="acc-email" className="input" type="email" required autoComplete="off" value={form.email}
          onChange={(e) => onChange({ email: e.target.value })} />
      </Field>
      <Field label="Mật khẩu tạm" htmlFor="acc-pass">
        <input id="acc-pass" className="input" type="text" required minLength={8} autoComplete="new-password"
          placeholder="Ít nhất 8 ký tự" value={form.password}
          onChange={(e) => onChange({ password: e.target.value })} />
      </Field>
      <Field label="Ban / vai trò" htmlFor="acc-role">
        <select id="acc-role" className="select" value={form.role}
          onChange={(e) => onChange({ role: e.target.value as ProfileRole })}>
          {PROFILE_ROLES.map((role) => (
            <option key={role} value={role}>{PROFILE_ROLE_LABELS[role]}</option>
          ))}
        </select>
        <p className="website-hint" style={{ marginTop: 6 }}>{PROFILE_ROLE_HINTS[form.role]}</p>
      </Field>
    </div>
    <FormError message={error} style={{ marginTop: 10 }} />
    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
      <button type="submit" className="btn btn-primary" disabled={creating || disabled}>
        <FiUserPlus /> {creating ? 'Đang tạo…' : 'Tạo tài khoản'}
      </button>
    </div>
  </form>
);

export default AccountCreateForm;
