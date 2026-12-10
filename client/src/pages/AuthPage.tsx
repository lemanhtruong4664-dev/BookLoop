import { useEffect, useState, type FormEvent } from 'react';
import { login, register } from '../api/auth';
import { SiteHeader } from '../components/SiteHeader';
import type { AuthUser } from '../types/auth';

export type AuthMode = 'login' | 'register';

interface AuthPageProps {
  mode: AuthMode;
  onAuthSuccess: (user: AuthUser) => void;
  onSwitchMode: (nextMode: AuthMode) => void;
  onBackToHome: () => void;
}

const INPUT_CLASS =
  'w-full rounded-xl border border-line-strong bg-card px-s3 py-s2 text-sm text-ink placeholder:text-ink-muted transition focus:border-accent-brand focus:ring-2 focus:ring-accent-line focus:outline-none';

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
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <SiteHeader
        showAuth={false}
        onNavigateHome={onBackToHome}
        backButton={{
          label: '← Back to textbooks',
          onClick: onBackToHome,
          disabled: isSubmitting,
        }}
      />

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-6xl flex-1 items-start justify-center px-s4 py-s6 sm:px-s5"
      >
        <section className="w-full max-w-md rounded-2xl border border-line bg-card p-s5 shadow-sm sm:p-s6">
          <h2 className="mt-0 mb-s2 text-xl font-extrabold tracking-tight text-ink">
            {isRegister ? 'Create your BookLoop account' : 'Sign in to BookLoop'}
          </h2>
          <p className="mt-0 mb-s5 text-sm leading-relaxed text-ink-muted">
            {isRegister
              ? 'Register with any valid email (including personal emails for K19+ students).'
              : 'Welcome back! Sign in with your registered email and password.'}
          </p>

          {errorMessage && (
            <div
              className="mb-s4 rounded-xl border border-err-line bg-err-bg px-s3 py-s2 text-sm text-err-ink"
              role="alert"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-s4" noValidate>
            {isRegister && (
              <div className="flex flex-col gap-s1">
                <label
                  htmlFor="auth-display-name"
                  className="flex items-center justify-between gap-s2 text-xs font-semibold text-ink-secondary"
                >
                  <span>Display Name *</span>
                  <span className="font-medium text-ink-muted">
                    {displayName.trim().length} / 50
                  </span>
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
                  className={INPUT_CLASS}
                />
              </div>
            )}

            <div className="flex flex-col gap-s1">
              <label
                htmlFor="auth-email"
                className="text-xs font-semibold text-ink-secondary"
              >
                Email *
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-s1">
              <label
                htmlFor="auth-password"
                className="text-xs font-semibold text-ink-secondary"
              >
                Password *
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  isRegister ? 'At least 8 characters' : 'Enter your password'
                }
                required
                className={INPUT_CLASS}
              />
            </div>

            <div className="pt-s1">
              <button
                type="submit"
                className="w-full cursor-pointer rounded-xl bg-accent-dark px-s4 py-s2 text-sm font-semibold text-on-dark shadow-sm transition hover:bg-accent-darker disabled:cursor-not-allowed disabled:opacity-60"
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

          <div className="mt-s5 flex items-center justify-center gap-s1 border-t border-line pt-s4 text-sm text-ink-secondary">
            {isRegister ? (
              <>
                <span>Already have an account?</span>
                <button
                  type="button"
                  className="cursor-pointer bg-transparent p-0 font-semibold text-accent-dark transition hover:text-accent-darker hover:underline disabled:cursor-not-allowed disabled:opacity-60"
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
                  className="cursor-pointer bg-transparent p-0 font-semibold text-accent-dark transition hover:text-accent-darker hover:underline disabled:cursor-not-allowed disabled:opacity-60"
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
