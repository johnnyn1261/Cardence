import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import LandingPage from '../pages/LandingPage';
import Login from '../pages/Login';
import Register from '../pages/Register';
import SettingsPage from '../pages/SettingsPage';
import App from '../App';

// Provide DeckIcon globally for LandingPage's collections tab showcase
globalThis.DeckIcon = () => <span data-testid="global-deck-icon" />;

const mockNavigate = vi.fn();
let mockLocationState = null;

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const mockLogin = vi.fn();
const mockRegister = vi.fn();
const mockLogout = vi.fn();
const mockUpdateProfile = vi.fn();
const mockLoginWithGoogle = vi.fn();
const mockShowToast = vi.fn();

let mockAuthValue = {
  user: null,
  loading: false,
  login: mockLogin,
  register: mockRegister,
  logout: mockLogout,
  updateProfile: mockUpdateProfile,
  loginWithGoogle: mockLoginWithGoogle,
};

vi.mock('../context/AuthContext', () => ({
  AuthProvider: ({ children }) => <>{children}</>,
  useAuth: () => mockAuthValue,
}));

vi.mock('../context/ToastContext', () => ({
  ToastProvider: ({ children }) => <>{children}</>,
  useToast: () => ({ showToast: mockShowToast, dismissToast: vi.fn() }),
}));

vi.mock('../components/Navbar', () => ({
  default: () => <nav data-testid="mock-navbar">Navbar</nav>,
}));

vi.mock('../components/Footer', () => ({
  default: () => <footer data-testid="mock-footer">Footer</footer>,
}));

describe('Auth, Landing, Settings Pages & App Routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockLocationState = null;
    mockAuthValue = {
      user: null,
      loading: false,
      login: mockLogin,
      register: mockRegister,
      logout: mockLogout,
      updateProfile: mockUpdateProfile,
      loginWithGoogle: mockLoginWithGoogle,
    };

    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({}),
        text: () => Promise.resolve('{}'),
      })
    );
  });

  afterEach(() => {
    delete window.google;
  });

  describe('LandingPage', () => {
    it('renders unauthenticated navigation and hero CTAs', () => {
      render(
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      );

      expect(screen.getAllByText('Sign In').length).toBeGreaterThanOrEqual(2);
      expect(screen.getByText('Get Started')).toBeInTheDocument();
      expect(screen.getByText('Create Free Account')).toBeInTheDocument();
      expect(screen.getByText('Get Started for Free')).toBeInTheDocument();
    });

    it('renders authenticated navigation and dashboard links when user is logged in', () => {
      mockAuthValue.user = { username: 'alice', displayName: 'Alice' };

      render(
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      );

      expect(screen.getAllByText('Go to Dashboard').length).toBe(2);
      expect(screen.getByText('Open Your Workspace')).toBeInTheDocument();
    });

    it('switches interactive showcase tabs and flips the demo flashcard', () => {
      render(
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      );

      // Default tab is Voice Flashcards
      expect(screen.getByText('Tactile 3D Cards with Audio')).toBeInTheDocument();
      const demoCardWrapper = screen.getByTitle('Click to flip card');
      const demoCard = demoCardWrapper.querySelector('.demo-flashcard');
      expect(demoCard).not.toHaveClass('demo-flashcard--flipped');

      fireEvent.click(demoCardWrapper);
      expect(demoCard).toHaveClass('demo-flashcard--flipped');

      // Switch to Arcade Modes tab
      fireEvent.click(screen.getByRole('button', { name: /Arcade Modes/i }));
      expect(screen.getByText('Three Distinct Arcade Modes')).toBeInTheDocument();

      // Switch to Collections tab
      fireEvent.click(screen.getByRole('button', { name: /Collections/i }));
      expect(screen.getByText('Structured Collections & Drag-and-Drop')).toBeInTheDocument();

      // Switch to Shared Study tab
      fireEvent.click(screen.getByRole('button', { name: /Shared Study/i }));
      expect(screen.getByText('Study Together in Real Time')).toBeInTheDocument();

      // Switch back to Voice Flashcards tab
      fireEvent.click(screen.getByRole('button', { name: /Voice Flashcards/i }));
      expect(screen.getByText('Tactile 3D Cards with Audio')).toBeInTheDocument();
    });
  });

  describe('Login Page', () => {
    it('submits username and password and navigates to /dashboard on success', async () => {
      mockLogin.mockResolvedValueOnce({ username: 'john' });

      render(
        <MemoryRouter>
          <Login />
        </MemoryRouter>
      );

      fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'john' } });
      fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } });
      fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

      await waitFor(() => {
        expect(mockLogin).toHaveBeenCalledWith('john', 'password123');
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
      });
    });

    it('displays error message when login fails', async () => {
      mockLogin.mockRejectedValueOnce(new Error('Invalid username or password'));

      render(
        <MemoryRouter>
          <Login />
        </MemoryRouter>
      );

      fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'john' } });
      fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrongpass' } });
      fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

      await waitFor(() => {
        expect(screen.getByText('Invalid username or password')).toBeInTheDocument();
      });
    });

    it('initializes Google Sign-In button and handles Google callback success and error', async () => {
      let googleCallback = null;
      window.google = {
        accounts: {
          id: {
            initialize: vi.fn((cfg) => {
              googleCallback = cfg.callback;
            }),
            renderButton: vi.fn(),
          },
        },
      };

      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ googleClientId: 'test-google-client-id' }),
        })
      );

      render(
        <MemoryRouter>
          <Login />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(window.google.accounts.id.initialize).toHaveBeenCalled();
        expect(window.google.accounts.id.renderButton).toHaveBeenCalled();
      });

      // Trigger Google callback success
      mockLoginWithGoogle.mockResolvedValueOnce({ username: 'googleuser' });
      await act(async () => {
        await googleCallback({ credential: 'mock-google-jwt' });
      });
      expect(mockLoginWithGoogle).toHaveBeenCalledWith('mock-google-jwt');
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard');

      // Trigger Google callback failure
      mockLoginWithGoogle.mockRejectedValueOnce(new Error('Google token invalid'));
      await act(async () => {
        await googleCallback({ credential: 'bad-jwt' });
      });
      expect(screen.getByText('Google token invalid')).toBeInTheDocument();
    });
  });

  describe('Register Page', () => {
    it('validates password mismatch and minimum password length', async () => {
      render(
        <MemoryRouter>
          <Register />
        </MemoryRouter>
      );

      fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'newuser' } });
      fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@example.com' } });
      fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short123' } });
      fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: 'different123' } });

      fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
      expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
      expect(mockRegister).not.toHaveBeenCalled();

      // Matching but < 8 characters
      fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } });
      fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: 'short' } });
      fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

      expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
      expect(mockRegister).not.toHaveBeenCalled();
    });

    it('submits valid registration form and navigates to /dashboard', async () => {
      mockRegister.mockResolvedValueOnce({ username: 'newuser' });

      render(
        <MemoryRouter>
          <Register />
        </MemoryRouter>
      );

      fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'newuser' } });
      fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@example.com' } });
      fireEvent.change(screen.getByLabelText(/Display Name/i), { target: { value: 'New User' } });
      fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } });
      fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: 'password123' } });

      fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

      await waitFor(() => {
        expect(mockRegister).toHaveBeenCalledWith('newuser', 'new@example.com', 'password123', 'New User');
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
      });
    });

    it('displays registration error and handles Google registration callback', async () => {
      let googleCallback = null;
      window.google = {
        accounts: {
          id: {
            initialize: vi.fn((cfg) => {
              googleCallback = cfg.callback;
            }),
            renderButton: vi.fn(),
          },
        },
      };

      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ googleClientId: 'reg-client-id' }),
        })
      );

      mockRegister.mockRejectedValueOnce(new Error('Username already taken'));

      render(
        <MemoryRouter>
          <Register />
        </MemoryRouter>
      );

      fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'existing' } });
      fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ex@example.com' } });
      fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } });
      fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: 'password123' } });

      fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

      await waitFor(() => {
        expect(screen.getByText('Username already taken')).toBeInTheDocument();
      });

      await waitFor(() => {
        expect(window.google.accounts.id.initialize).toHaveBeenCalled();
      });

      mockLoginWithGoogle.mockRejectedValueOnce(new Error('Google registration failed'));
      await act(async () => {
        await googleCallback({ credential: 'google-cred' });
      });
      expect(screen.getByText('Google registration failed')).toBeInTheDocument();
    });
  });

  describe('SettingsPage', () => {
    beforeEach(() => {
      mockAuthValue.user = {
        username: 'johndoe',
        email: 'john@example.com',
        displayName: 'John Doe',
        avatar: '',
      };
    });

    it('validates and updates Account settings (username, email, password)', async () => {
      mockUpdateProfile.mockResolvedValueOnce({});

      render(
        <MemoryRouter>
          <SettingsPage />
        </MemoryRouter>
      );

      // Account tab is active by default
      const usernameInput = screen.getByLabelText('Username');
      const emailInput = screen.getByLabelText('Email Address');
      const currentPassInput = screen.getByLabelText('Current Password');
      const newPassInput = screen.getByLabelText(/^New Password/i);
      const confirmPassInput = screen.getByLabelText('Confirm New Password');

      // Mismatched new passwords
      fireEvent.change(newPassInput, { target: { value: 'newpassword123' } });
      fireEvent.change(confirmPassInput, { target: { value: 'mismatch123' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
      expect(screen.getByText('New passwords do not match')).toBeInTheDocument();

      // Too short new password
      fireEvent.change(newPassInput, { target: { value: 'short' } });
      fireEvent.change(confirmPassInput, { target: { value: 'short' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
      expect(screen.getByText('New password must be at least 8 characters long')).toBeInTheDocument();

      // Sensitive change without current password
      fireEvent.change(newPassInput, { target: { value: '' } });
      fireEvent.change(confirmPassInput, { target: { value: '' } });
      fireEvent.change(usernameInput, { target: { value: 'johnny' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
      expect(
        screen.getByText('Current password is required to change username, email, or password')
      ).toBeInTheDocument();

      // Provide current password and submit successfully
      fireEvent.change(emailInput, { target: { value: 'johnny@example.com' } });
      fireEvent.change(currentPassInput, { target: { value: 'oldpass123' } });
      fireEvent.change(newPassInput, { target: { value: 'newpass1234' } });
      fireEvent.change(confirmPassInput, { target: { value: 'newpass1234' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(mockUpdateProfile).toHaveBeenCalledWith(
          'johnny',
          'johnny@example.com',
          'John Doe',
          'oldpass123',
          'newpass1234'
        );
        expect(mockShowToast).toHaveBeenCalledWith('Account settings updated successfully!', 'success');
      });

      // Cancel button navigates to /dashboard
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    it('handles Profile tab: emoji selection, avatar image upload, removal, and saving profile', async () => {
      mockUpdateProfile.mockResolvedValueOnce({});

      render(
        <MemoryRouter>
          <SettingsPage />
        </MemoryRouter>
      );

      // Switch to Profile tab
      fireEvent.click(screen.getByRole('button', { name: 'Profile' }));

      // Select an emoji avatar
      const foxEmojiBtn = screen.getByRole('button', { name: '🦊' });
      fireEvent.click(foxEmojiBtn);
      expect(foxEmojiBtn).toHaveClass('active');

      // Remove avatar button should appear and clear avatar
      const removeBtn = screen.getByRole('button', { name: /Remove Picture/i });
      fireEvent.click(removeBtn);
      expect(foxEmojiBtn).not.toHaveClass('active');

      // Test invalid file type upload
      const fileInput = document.getElementById('avatar-file-input');
      const textFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
      fireEvent.change(fileInput, { target: { files: [textFile] } });
      expect(screen.getByText('Only image files are allowed')).toBeInTheDocument();

      // Test oversized image (>5MB)
      const largeFile = new File([new ArrayBuffer(6 * 1024 * 1024)], 'huge.png', { type: 'image/png' });
      fireEvent.change(fileInput, { target: { files: [largeFile] } });
      expect(screen.getByText('Image must be smaller than 5MB')).toBeInTheDocument();

      // Test valid image upload to MinIO
      global.fetch = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              uploadUrl: 'http://minio/upload-avatar',
              publicUrl: 'https://cdn.example.com/avatar.png',
            }),
        })
        .mockResolvedValueOnce({
          ok: true,
        });

      const validImg = new File(['imgbytes'], 'avatar.png', { type: 'image/png' });
      fireEvent.change(fileInput, { target: { files: [validImg] } });

      await waitFor(() => {
        expect(mockShowToast).toHaveBeenCalledWith(
          'Image uploaded successfully! Remember to save changes.',
          'success'
        );
      });

      const previewImg = screen.getByAltText('Avatar Preview');
      expect(previewImg).toHaveAttribute('src', 'https://cdn.example.com/avatar.png');
      // Trigger image error fallback
      fireEvent.error(previewImg);

      // Change display name and save profile
      const displayInput = screen.getByLabelText('Display Name');
      fireEvent.change(displayInput, { target: { value: 'Johnny D' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(mockUpdateProfile).toHaveBeenCalledWith(
          'johndoe',
          'john@example.com',
          'Johnny D',
          null,
          null,
          'https://cdn.example.com/avatar.png'
        );
        expect(mockShowToast).toHaveBeenCalledWith('Profile updated successfully!', 'success');
      });
    });

    it('handles Study tab and Preferences tab settings updates', () => {
      render(
        <MemoryRouter>
          <SettingsPage />
        </MemoryRouter>
      );

      // Switch to Study tab
      fireEvent.click(screen.getByRole('button', { name: 'Study' }));

      // Change Daily Duration Goal
      fireEvent.change(screen.getByLabelText('Daily Duration Goal'), { target: { value: '30' } });
      expect(localStorage.getItem('pref-daily-goal-value')).toBe('30');
      expect(mockShowToast).toHaveBeenCalledWith('Daily goal progress has been reset', 'warning');

      // Switch Goal Type to Number of Cards
      fireEvent.click(screen.getByRole('button', { name: /Number of Cards/i }));
      expect(localStorage.getItem('pref-daily-goal-type')).toBe('cards');
      expect(localStorage.getItem('pref-daily-goal-value')).toBe('16');

      // Change Daily Cards Goal
      fireEvent.change(screen.getByLabelText('Daily Cards Goal'), { target: { value: '32' } });
      expect(localStorage.getItem('pref-daily-goal-value')).toBe('32');

      // Change Autoplay duration & Play audio on flip
      fireEvent.change(screen.getByLabelText('Autoplay duration between cards'), { target: { value: '15' } });
      expect(localStorage.getItem('pref-autoplay-duration')).toBe('15');

      const audioFlipCheckbox = screen.getByLabelText('Play audio annotation on flip');
      fireEvent.click(audioFlipCheckbox);
      expect(localStorage.getItem('pref-play-audio-on-flip')).toBe('true');

      // Switch to Preferences tab
      fireEvent.click(screen.getByRole('button', { name: 'Preferences' }));

      fireEvent.click(screen.getByRole('button', { name: /Dark/i }));
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

      fireEvent.click(screen.getByRole('button', { name: /Light/i }));
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');

      fireEvent.click(screen.getByTitle('Ocean Blue'));
      expect(document.documentElement.getAttribute('data-color')).toBe('blue');

      fireEvent.click(screen.getByTitle('High Contrast Accessibility'));
      expect(document.documentElement.getAttribute('data-color')).toBe('high-contrast');

      fireEvent.click(screen.getByRole('button', { name: /Editorial Serif/i }));
      expect(localStorage.getItem('pref-card-font-johndoe')).toBe('serif');

      fireEvent.click(screen.getByRole('button', { name: /Dyslexic-Friendly/i }));
      expect(localStorage.getItem('pref-card-font-johndoe')).toBe('dyslexic');

      fireEvent.click(screen.getByRole('button', { name: /Monospace/i }));
      expect(localStorage.getItem('pref-card-font-johndoe')).toBe('mono');
    });
  });

  describe('App Component & Route Guards', () => {
    it('renders LandingPage on / when unauthenticated and sets dark teal-navy theme', async () => {
      window.history.pushState({}, '', '/');
      render(<App />);

      await waitFor(() => {
        expect(screen.getByText(/Study decks built for/i)).toBeInTheDocument();
      });
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
      expect(document.documentElement.getAttribute('data-color')).toBe('teal-navy');
    });

    it('redirects authenticated user from public route /login to /dashboard', async () => {
      mockAuthValue.user = { username: 'alice', displayName: 'Alice' };
      window.history.pushState({}, '', '/login');

      render(<App />);

      await waitFor(() => {
        expect(screen.getByTestId('mock-navbar')).toBeInTheDocument();
      });
    });

    it('redirects unauthenticated user from protected route /settings to /login', async () => {
      mockAuthValue.user = null;
      window.history.pushState({}, '', '/settings');

      render(<App />);

      await waitFor(() => {
        expect(screen.getByText('Welcome back. Sign in to continue.')).toBeInTheDocument();
      });
    });
  });
});
