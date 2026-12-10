import { BookOpen, LogOut } from 'lucide-react';
import type { AuthUser } from '../types/auth';

interface BackButtonConfig {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

interface SiteHeaderProps {
  currentUser?: AuthUser | null;
  isAuthLoading?: boolean;
  showAuth?: boolean;
  availableCount?: number;
  soldCount?: number;
  backButton?: BackButtonConfig;
  onNavigateHome?: () => void;
  onNavigateMyListings?: () => void;
  onNavigateLogin?: () => void;
  onNavigateRegister?: () => void;
  onLogout?: () => void;
}

export function SiteHeader({
  currentUser = null,
  isAuthLoading = false,
  showAuth = true,
  availableCount,
  soldCount,
  backButton,
  onNavigateHome,
  onNavigateMyListings,
  onNavigateLogin,
  onNavigateRegister,
  onLogout,
}: SiteHeaderProps) {
  const brandIcon = (
    <span
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent-brand to-accent-dark text-on-dark shadow-sm"
      aria-hidden="true"
    >
      <BookOpen className="h-5 w-5" aria-hidden="true" />
    </span>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-card/95 backdrop-blur">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-s3 px-s4 py-s3 sm:px-s5">
        <div className="flex items-center gap-s3">
          {!onNavigateHome && brandIcon}
          <div>
            <h1 className="m-0 font-extrabold tracking-tight text-ink">
              {onNavigateHome ? (
                <button
                  type="button"
                  onClick={onNavigateHome}
                  className="inline-flex cursor-pointer items-center gap-s3 rounded-xl bg-transparent p-0 text-left text-inherit transition hover:text-accent-dark"
                >
                  {brandIcon}
                  <span>BookLoop</span>
                </button>
              ) : (
                'BookLoop'
              )}
            </h1>
            <p className="m-0 text-xs text-ink-muted sm:text-sm">
              FPT University (Da Nang) – Second-Hand Campus Textbook Exchange
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-s2 sm:gap-s3">
          {backButton && (
            <button
              type="button"
              onClick={backButton.onClick}
              disabled={backButton.disabled}
              className="inline-flex cursor-pointer items-center gap-s2 rounded-lg border border-line bg-card px-s3 py-s2 text-sm font-semibold text-ink-secondary transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60"
            >
              {backButton.label}
            </button>
          )}

          {typeof availableCount === 'number' && (
            <span className="inline-flex items-center rounded-full bg-accent-tint px-s3 py-s1 text-xs font-semibold text-accent-darker ring-1 ring-accent-line sm:text-sm">
              {availableCount} available
            </span>
          )}

          {typeof soldCount === 'number' && (
            <span className="inline-flex items-center rounded-full bg-card-muted px-s3 py-s1 text-xs font-semibold text-ink-secondary ring-1 ring-line sm:text-sm">
              {soldCount} sold
            </span>
          )}

          {showAuth && (
            <nav
              className="flex flex-wrap items-center gap-s2"
              aria-label="Account navigation"
            >
              {isAuthLoading ? (
                <span className="text-xs font-medium text-ink-muted">
                  Checking session...
                </span>
              ) : currentUser ? (
                <>
                  {onNavigateMyListings && (
                    <button
                      type="button"
                      onClick={onNavigateMyListings}
                      className="inline-flex cursor-pointer items-center rounded-lg border border-line bg-card px-s3 py-s2 text-sm font-semibold text-ink-secondary transition hover:border-accent-line hover:bg-accent-tint hover:text-accent-darker"
                    >
                      My Listings
                    </button>
                  )}
                  <span
                    className="inline-flex items-center gap-s2 rounded-full border border-line bg-canvas py-s1 pr-s3 pl-s2 text-sm font-semibold text-ink"
                    title={currentUser.email}
                  >
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-accent-pill text-xs font-bold text-accent-darker"
                      aria-hidden="true"
                    >
                      {currentUser.displayName.charAt(0).toUpperCase()}
                    </span>
                    <span>{currentUser.displayName}</span>
                  </span>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex cursor-pointer items-center gap-s2 rounded-lg border border-line bg-card px-s3 py-s2 text-sm font-semibold text-ink-secondary transition hover:bg-card-muted"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onNavigateLogin}
                    className="inline-flex cursor-pointer items-center rounded-lg border border-line bg-card px-s3 py-s2 text-sm font-semibold text-ink-secondary transition hover:bg-canvas"
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={onNavigateRegister}
                    className="inline-flex cursor-pointer items-center rounded-lg bg-accent-dark px-s3 py-s2 text-sm font-semibold text-on-dark shadow-sm transition hover:bg-accent-darker"
                  >
                    Register
                  </button>
                </>
              )}
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}
