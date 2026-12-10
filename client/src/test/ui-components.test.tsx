import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BookCover } from '../components/BookCover';
import { SiteHeader } from '../components/SiteHeader';
import type { AuthUser } from '../types/auth';

const MEMBER: AuthUser = {
  id: 'user-1',
  email: 'linh@example.com',
  displayName: 'Linh Nguyen',
};

describe('BookCover component', () => {
  it('renders the courseCode badge by default and hides it when showCourseBadge is false', () => {
    const { rerender } = render(
      <BookCover title="Minna no Nihongo I" courseCode="JPD113" />
    );
    expect(screen.getByText('JPD113')).toBeInTheDocument();

    rerender(
      <BookCover
        title="Minna no Nihongo I"
        courseCode="JPD113"
        showCourseBadge={false}
      />
    );
    expect(screen.queryByText('JPD113')).not.toBeInTheDocument();
  });

  it('applies sold visual styling only when isSold is true', () => {
    const { container, rerender } = render(
      <BookCover title="Calculus" courseCode="MAE101" isSold={false} />
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).not.toContain('opacity-75');
    expect(root.className).not.toContain('saturate-50');

    rerender(<BookCover title="Calculus" courseCode="MAE101" isSold={true} />);
    expect(root.className).toContain('opacity-75');
    expect(root.className).toContain('saturate-50');
  });

  it('uses card sizing by default and detail sizing when size="detail"', () => {
    const { container, rerender } = render(
      <BookCover title="Java OOP" courseCode="PRO192" size="card" />
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain('h-36');
    expect(root.className).not.toContain('min-h-[220px]');

    rerender(<BookCover title="Java OOP" courseCode="PRO192" size="detail" />);
    expect(root.className).toContain('min-h-[220px]');
    expect(root.className).not.toContain('h-36');
  });
});

describe('SiteHeader component', () => {
  it('renders guest actions, skip link, and availability count', () => {
    const onNavigateLogin = vi.fn();
    const onNavigateRegister = vi.fn();

    render(
      <SiteHeader
        currentUser={null}
        availableCount={12}
        onNavigateLogin={onNavigateLogin}
        onNavigateRegister={onNavigateRegister}
      />
    );

    expect(
      screen.getByRole('link', { name: 'Skip to main content' })
    ).toHaveAttribute('href', '#main-content');
    expect(
      screen.getByRole('heading', { name: 'BookLoop', level: 1 })
    ).toBeInTheDocument();
    expect(screen.getByText('12 available')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(onNavigateLogin).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Register' }));
    expect(onNavigateRegister).toHaveBeenCalledTimes(1);
  });

  it('renders authenticated user controls, My Listings, and sold count', () => {
    const onNavigateMyListings = vi.fn();
    const onLogout = vi.fn();

    render(
      <SiteHeader
        currentUser={MEMBER}
        availableCount={3}
        soldCount={2}
        onNavigateMyListings={onNavigateMyListings}
        onLogout={onLogout}
      />
    );

    expect(screen.getByText('3 available')).toBeInTheDocument();
    expect(screen.getByText('2 sold')).toBeInTheDocument();
    expect(screen.getByText('Linh Nguyen')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'My Listings' }));
    expect(onNavigateMyListings).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('shows loading state while auth session is being checked', () => {
    render(<SiteHeader isAuthLoading={true} />);

    expect(screen.getByText('Checking session...')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Sign in' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Log out' })
    ).not.toBeInTheDocument();
  });

  it('renders a single interactive BookLoop home button and backButton when provided', () => {
    const onNavigateHome = vi.fn();
    const onBack = vi.fn();

    const { rerender } = render(
      <SiteHeader
        showAuth={false}
        onNavigateHome={onNavigateHome}
        backButton={{ label: '← Back to textbooks', onClick: onBack }}
      />
    );

    const homeButton = screen.getByRole('button', { name: 'BookLoop' });
    fireEvent.click(homeButton);
    expect(onNavigateHome).toHaveBeenCalledTimes(1);

    const backBtn = screen.getByRole('button', { name: '← Back to textbooks' });
    fireEvent.click(backBtn);
    expect(onBack).toHaveBeenCalledTimes(1);

    rerender(
      <SiteHeader
        showAuth={false}
        onNavigateHome={onNavigateHome}
        backButton={{
          label: '← Back to textbooks',
          onClick: onBack,
          disabled: true,
        }}
      />
    );
    expect(
      screen.getByRole('button', { name: '← Back to textbooks' })
    ).toBeDisabled();
  });
});
