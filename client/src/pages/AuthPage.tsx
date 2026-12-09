import { useEffect, useState, type FormEvent } from 'react';
import { login, register } from '../api/auth';
import type { AuthUser } from '../types/auth';

export type AuthMode = 'login' | 'register';

interface AuthPageProps {
  mode: AuthMode;
  onAuthSuccess: (user: AuthUser) => void;
  onSwitchMode: (nextMode: AuthMode) => void;
  onBackToHome: () => void;
}

export function AuthPage({
  mode,
  onAuthSuccess,
  onSwitchMode,
  onBackToHome,
}: AuthPageProps) {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isRegister = mode === 'register';

  useEffect(() => {
    setErrorMessage(null);
    setPassword('');
  }, [mode]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    const trimmedName = displayName.trim();

    if (isRegister && (trimmedName.length < 2 || trimmedName.length > 50)) {
      setErrorMessage('Display name must be between 2 and 50 characters');
      return;
    }

    if (!trimmedEmail) {
      setErrorMessage('Email is required');
      return;
    }

    if (isRegister && password.length < 8) {
      setErrorMessage('Password must be at least 8 characters');
      return;
    }

    if (!isRegister && password.length === 0) {
      setErrorMessage('Password is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = isRegister
        ? await register({
            email: trimmedEmail,
            password,
            displayName: trimmedName,
          })
        : await login({
            email: trimmedEmail,
            password,
          });

      onAuthSuccess(result.user);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : isRegister
            ? 'Failed to create account'
            : 'Failed to sign in'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page-container">
      <header className="site-header">
        <div>
          <h1>BookLoop</h1>
          <p className="subtitle">
            FPT University (Da Nang) – Second-Hand Campus Textbook Exchange
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onBackToHome}
          disabled={isSubmitting}
        >
          ← Back to textbooks
        </button>
      </header>

      <main className="auth-layout">
        <section className="panel auth-panel">
          <h2>{isRegister ? 'Create your BookLoop account' : 'Sign in to BookLoop'}</h2>
          <p className="auth-subtitle">
            {isRegister
              ? 'Register with any valid email (including personal emails for K19+ students).'
              : 'Welcome back! Sign in with your registered email and password.'}
          </p>

          {errorMessage && (
            <div className="alert alert-error" role="alert">
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="listing-form" noValidate>
            {isRegister && (
              <div className="form-group">
                <label htmlFor="auth-display-name">
                  Display Name *
                  <span className="char-counter">{displayName.trim().length} / 50</span>
                </label>
                <input
                  id="auth-display-name"
                  type="text"
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g., Linh Nguyen"
                  maxLength={50}
                  required
                />
              </div>
            )}

            <div className="form-group">
              <label htmlFor="auth-email">Email *</label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="auth-password">Password *</label>
              <input
                id="auth-password"
                type="password"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? 'At least 8 characters' : 'Enter your password'}
                required
              />
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? isRegister
                    ? 'Creating account...'
                    : 'Signing in...'
                  : isRegister
                    ? 'Create Account'
                    : 'Sign In'}
              </button>
            </div>
          </form>

          <div className="auth-footer">
            {isRegister ? (
              <>
                <span>Already have an account?</span>
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => onSwitchMode('login')}
                  disabled={isSubmitting}
                >
                  Sign in
                </button>
              </>
            ) : (
              <>
                <span>New to BookLoop?</span>
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => onSwitchMode('register')}
                  disabled={isSubmitting}
                >
                  Create an account
                </button>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
