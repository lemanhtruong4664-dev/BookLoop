import { useCallback, useEffect, useState } from 'react';
import { fetchCurrentUser, getStoredToken, logout } from './api/auth';
import { AuthPage, type AuthMode } from './pages/AuthPage';
import { ListingDetailPage } from './pages/ListingDetailPage';
import { ListingsPage } from './pages/ListingsPage';
import { MyListingsPage } from './pages/MyListingsPage';
import type { AuthUser } from './types/auth';
import './App.css';

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname || '/';
}

const LISTING_DETAIL_PATH = /^\/listings\/([^/]+)$/;

/** Returns the listing id for `/listings/:id`, or null for any other path. */
function matchListingDetailPath(pathname: string): string | null {
  const match = LISTING_DETAIL_PATH.exec(pathname);
  if (!match) {
    return null;
  }
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

function listingDetailPath(id: string): string {
  return `/listings/${encodeURIComponent(id)}`;
}

export function App() {
  const [pathname, setPathname] = useState(() =>
    normalizePathname(window.location.pathname)
  );
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(() =>
    Boolean(getStoredToken())
  );
  const [postAuthPath, setPostAuthPath] = useState('/');

  const navigate = useCallback((nextPath: string) => {
    const normalized = normalizePathname(nextPath);
    if (normalizePathname(window.location.pathname) !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setPathname(normalized);
  }, []);

  useEffect(() => {
    function handlePopState() {
      setPathname(normalizePathname(window.location.pathname));
    }
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  useEffect(() => {
    if (!getStoredToken()) {
      setIsAuthLoading(false);
      return;
    }

    const controller = new AbortController();
    fetchCurrentUser(controller.signal)
      .then((user) => {
        if (!controller.signal.aborted) {
          setCurrentUser(user);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCurrentUser(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsAuthLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (currentUser && (pathname === '/login' || pathname === '/register')) {
      navigate(postAuthPath);
    }
  }, [currentUser, pathname, postAuthPath, navigate]);

  function navigateToAuth(mode: AuthMode, returnTo = '/') {
    setPostAuthPath(returnTo);
    navigate(mode === 'register' ? '/register' : '/login');
  }

  function handleAuthSuccess(user: AuthUser) {
    setCurrentUser(user);
    const destination = postAuthPath;
    setPostAuthPath('/');
    navigate(destination);
  }

  function handleSwitchAuthMode(nextMode: AuthMode) {
    navigate(nextMode === 'register' ? '/register' : '/login');
  }

  async function handleLogout() {
    await logout();
    setCurrentUser(null);
  }

  if (pathname === '/login' || pathname === '/register') {
    return (
      <AuthPage
        mode={pathname === '/register' ? 'register' : 'login'}
        onAuthSuccess={handleAuthSuccess}
        onSwitchMode={handleSwitchAuthMode}
        onBackToHome={() => navigate('/')}
      />
    );
  }

  if (pathname === '/my-listings') {
    return (
      <MyListingsPage
        currentUser={currentUser}
        isAuthLoading={isAuthLoading}
        onNavigateHome={() => navigate('/')}
        onNavigateLogin={() => navigateToAuth('login', '/my-listings')}
        onNavigateRegister={() => navigateToAuth('register', '/my-listings')}
        onNavigateListing={(id) => navigate(listingDetailPath(id))}
        onLogout={() => void handleLogout()}
      />
    );
  }

  const detailListingId = matchListingDetailPath(pathname);
  if (detailListingId) {
    return (
      <ListingDetailPage
        listingId={detailListingId}
        currentUser={currentUser}
        isAuthLoading={isAuthLoading}
        onNavigateHome={() => navigate('/')}
        onNavigateLogin={() => navigateToAuth('login', pathname)}
        onNavigateRegister={() => navigateToAuth('register', pathname)}
        onNavigateMyListings={
          currentUser ? () => navigate('/my-listings') : undefined
        }
        onLogout={() => void handleLogout()}
      />
    );
  }

  return (
    <ListingsPage
      currentUser={currentUser}
      isAuthLoading={isAuthLoading}
      onNavigateLogin={() => navigateToAuth('login', '/')}
      onNavigateRegister={() => navigateToAuth('register', '/')}
      onNavigateMyListings={() => navigate('/my-listings')}
      onNavigateListing={(id) => navigate(listingDetailPath(id))}
      onLogout={() => void handleLogout()}
    />
  );
}

export default App;
