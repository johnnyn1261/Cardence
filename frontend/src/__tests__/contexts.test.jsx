import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ToastProvider, useToast } from '../context/ToastContext';

function AuthConsumer() {
  const { user, loading, login, register, logout, updateProfile, loginWithGoogle } = useAuth();
  const [error, setError] = React.useState('');

  return (
    <div>
      <div data-testid="loading">{loading ? 'loading' : 'ready'}</div>
      <div data-testid="user">{user ? JSON.stringify(user) : 'null'}</div>
      {error && <div data-testid="error">{error}</div>}
      <button
        onClick={() => login('alice', 'pass123').catch(e => setError(e.message))}
      >
        Login
      </button>
      <button
        onClick={() => register('bob', 'bob@example.com', 'pass123', 'Bob').catch(e => setError(e.message))}
      >
        Register
      </button>
      <button onClick={() => logout()}>Logout</button>
      <button
        onClick={() =>
          updateProfile('alice2', 'alice2@example.com', 'Alice 2', 'oldpass', 'newpass', '🦊').catch(e =>
            setError(e.message)
          )
        }
      >
        UpdateProfile
      </button>
      <button
        onClick={() => loginWithGoogle('google-id-token').catch(e => setError(e.message))}
      >
        GoogleLogin
      </button>
    </div>
  );
}

describe('AuthContext', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('throws error when useAuth is used outside AuthProvider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function BadComponent() {
      useAuth();
      return null;
    }
    expect(() => render(<BadComponent />)).toThrow('useAuth must be used within an AuthProvider');
    spy.mockRestore();
  });

  it('initializes with loading false and null user when no token in localStorage', async () => {
    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('ready');
    });
    expect(screen.getByTestId('user')).toHaveTextContent('null');
  });

  it('validates existing token on mount and sets user on success', async () => {
    localStorage.setItem('token', 'existing-token');
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ username: 'alice', email: 'alice@test.com', displayName: 'Alice' })
    });

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('ready');
    });
    expect(screen.getByTestId('user')).toHaveTextContent('"username":"alice"');
    expect(screen.getByTestId('user')).toHaveTextContent('"token":"existing-token"');
  });

  it('removes invalid token on mount when /api/auth/me fails', async () => {
    localStorage.setItem('token', 'bad-token');
    globalThis.fetch.mockResolvedValueOnce({
      ok: false
    });

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('ready');
    });
    expect(screen.getByTestId('user')).toHaveTextContent('null');
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('handles login success and failure', async () => {
    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    // Test failure first
    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      json: () => Promise.resolve({ message: 'Bad credentials' })
    });

    fireEvent.click(screen.getByText('Login'));
    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('Bad credentials');
    });

    // Test failure with non-JSON error
    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      json: () => Promise.reject(new Error('not json'))
    });
    fireEvent.click(screen.getByText('Login'));
    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('Invalid username or password');
    });

    // Test success
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          token: 'new-jwt',
          username: 'alice',
          email: 'alice@example.com',
          displayName: 'Alice',
          avatar: '🐱'
        })
    });

    fireEvent.click(screen.getByText('Login'));
    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('"username":"alice"');
    });
    expect(localStorage.getItem('token')).toBe('new-jwt');
  });

  it('handles register success and failure, and logout', async () => {
    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    // Register failure
    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      json: () => Promise.reject(new Error('fail'))
    });
    fireEvent.click(screen.getByText('Register'));
    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('Registration failed');
    });

    // Register success
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          token: 'reg-jwt',
          username: 'bob',
          email: 'bob@example.com',
          displayName: 'Bob',
          avatar: null
        })
    });
    fireEvent.click(screen.getByText('Register'));
    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('"username":"bob"');
    });
    expect(localStorage.getItem('token')).toBe('reg-jwt');

    // Logout
    fireEvent.click(screen.getByText('Logout'));
    expect(screen.getByTestId('user')).toHaveTextContent('null');
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('handles updateProfile and loginWithGoogle success and failure', async () => {
    localStorage.setItem('token', 'init-token');
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ username: 'alice', email: 'a@a.com', displayName: 'Alice' })
    });

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('ready');
    });

    // updateProfile failure
    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      json: () => Promise.reject(new Error('err'))
    });
    fireEvent.click(screen.getByText('UpdateProfile'));
    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('Failed to update profile');
    });

    // updateProfile success
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          token: 'updated-jwt',
          username: 'alice2',
          email: 'alice2@example.com',
          displayName: 'Alice 2',
          avatar: '🦊'
        })
    });
    fireEvent.click(screen.getByText('UpdateProfile'));
    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('"username":"alice2"');
    });

    // loginWithGoogle failure
    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      json: () => Promise.reject(new Error('err'))
    });
    fireEvent.click(screen.getByText('GoogleLogin'));
    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('Google authentication failed');
    });

    // loginWithGoogle success
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          token: 'google-jwt',
          username: 'guser',
          email: 'g@gmail.com',
          displayName: 'G User',
          avatar: 'https://lh3.googleusercontent.com/a/photo'
        })
    });
    fireEvent.click(screen.getByText('GoogleLogin'));
    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('"username":"guser"');
    });
  });
});

function ToastConsumer() {
  const { showToast } = useToast();
  return (
    <div>
      <button onClick={() => showToast('Default error toast')}>Show Default</button>
      <button onClick={() => showToast('Success message', 'success', 2000)}>Show Success</button>
      <button onClick={() => showToast('Info message', 'info', 5000)}>Show Info</button>
    </div>
  );
}

describe('ToastContext', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('throws error when useToast is used outside ToastProvider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function BadComponent() {
      useToast();
      return null;
    }
    expect(() => render(<BadComponent />)).toThrow('useToast must be used within a ToastProvider');
    spy.mockRestore();
  });

  it('shows toasts with different types, auto-dismisses after duration, and supports manual dismiss', () => {
    render(
      <ToastProvider>
        <ToastConsumer />
      </ToastProvider>
    );

    // Initially no toasts
    expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument();

    // Show default error toast
    fireEvent.click(screen.getByText('Show Default'));
    expect(screen.getByText('Default error toast')).toBeInTheDocument();
    expect(screen.getByText('Default error toast').closest('.toast')).toHaveClass('toast--error');

    // Show success toast with 2000ms duration
    fireEvent.click(screen.getByText('Show Success'));
    expect(screen.getByText('Success message')).toBeInTheDocument();
    expect(screen.getByText('Success message').closest('.toast')).toHaveClass('toast--success');

    // Manual dismiss of the first toast
    const dismissButtons = screen.getAllByRole('button', { name: 'Dismiss' });
    fireEvent.click(dismissButtons[0]);
    expect(screen.queryByText('Default error toast')).not.toBeInTheDocument();

    // Auto-dismiss of the second toast after 2000ms
    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(screen.queryByText('Success message')).not.toBeInTheDocument();
  });
});
