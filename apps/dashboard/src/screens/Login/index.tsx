import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { HOME_PATH } from '../../layout/nav';
import logoImg from '../../assets/logobtnsg.jpg';
import { useAuth } from '../../auth/AuthContext';

// Không có tự đăng ký: tài khoản do Trưởng ban tạo ở mục "Tạo tài khoản".
const LoginScreen = () => {
  const { isAuthenticated, loading, isDemo, signIn } = useAuth();

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  if (loading) return null;
  if (isDemo || isAuthenticated) return <Navigate to={HOME_PATH} replace />;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Vui lòng nhập email và mật khẩu.');
      return;
    }

    setIsSubmitting(true);
    try {
      const message = await signIn(email.trim(), password);
      if (message) setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={styles.wrap}>
      <form className="card" style={styles.card} onSubmit={handleSubmit}>
        <div style={styles.brand}>
          <img src={logoImg} alt="Logo BTNSG" style={styles.logo} />
          <div>
            <div style={styles.brandName}>Ban Thanh Niên</div>
            <div style={styles.brandSub}>HTTL Sài Gòn — Dashboard nội bộ</div>
          </div>
        </div>

        <h2 style={styles.title}>Đăng nhập</h2>

        <div className="field" style={styles.field}>
          <label className="field-label" htmlFor="login-email">Email</label>
          <input
            id="login-email"
            className="input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ban@example.com"
            autoComplete="username"
          />
        </div>

        <div className="field" style={styles.field}>
          <label className="field-label" htmlFor="login-password">Mật khẩu</label>
          <input
            id="login-password"
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
          />
        </div>

        {error && <div className="form-error">{error}</div>}

        <button className="btn btn-primary" type="submit" disabled={isSubmitting} style={styles.submit}>
          {isSubmitting ? 'Đang xử lý…' : 'Đăng nhập'}
        </button>

        <p style={styles.hint}>Chưa có tài khoản? Liên hệ Trưởng ban để được cấp.</p>
      </form>
    </div>
  );
};

export default LoginScreen;

const styles = {
  wrap: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--paper)',
    padding: 20,
  },
  card: { width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column' as const, gap: 12 },
  brand: { display: 'flex', alignItems: 'center', gap: 12 },
  logo: { width: 44, height: 44, borderRadius: 10, objectFit: 'cover' as const },
  brandName: { fontWeight: 800, color: 'var(--ink)' },
  brandSub: { fontSize: '0.78rem', color: 'var(--ink-3)' },
  title: { fontSize: '1.2rem', margin: '6px 0 2px' },
  field: { marginBottom: 2 },
  submit: { marginTop: 6 },
  hint: { margin: 0, textAlign: 'center' as const, fontSize: '0.82rem', color: 'var(--ink-3)' },
};
