import { buildApiUrl } from './config';
import type {
  AuthResponse,
  AuthUser,
  LoginInput,
  RegisterInput,
} from '../types/auth';

const TOKEN_STORAGE_KEY = 'bookloop_auth_token';

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // ignore storage errors in restricted browsing modes
  }
}

export function clearStoredToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors in restricted browsing modes
  }
}

async function handleJsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errData = (await response.json()) as { error?: string };
      if (errData?.error) {
        message = errData.error;
      }
    } catch {
      // keep fallback message
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export async function register(input: RegisterInput): Promise<AuthResponse> {
  const response = await fetch(buildApiUrl('/api/auth/register'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await handleJsonResponse<AuthResponse>(response);
  setStoredToken(data.token);
  return data;
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  const response = await fetch(buildApiUrl('/api/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await handleJsonResponse<AuthResponse>(response);
  setStoredToken(data.token);
  return data;
}

export async function fetchCurrentUser(
  signal?: AbortSignal
): Promise<AuthUser | null> {
  const token = getStoredToken();
  if (!token) {
    return null;
  }

  const response = await fetch(buildApiUrl('/api/auth/me'), {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    signal,
  });

  if (response.status === 401) {
    clearStoredToken();
    return null;
  }

  const data = await handleJsonResponse<{ user: AuthUser }>(response);
  return data.user;
}

export async function logout(): Promise<void> {
  const token = getStoredToken();
  clearStoredToken();

  try {
    await fetch(buildApiUrl('/api/auth/logout'), {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
  } catch {
    // local token is already cleared
  }
}
