import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

const getTodayDateString = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  // Determine starting tab based on navigation state
  const defaultTab = location.state?.defaultTab || 'account';
  const [settingsTab, setSettingsTab] = useState(defaultTab);

  // Profile Form states
  const [displayName, setDisplayName] = useState('');
  const [avatar, setAvatar] = useState('');
  const [avatarError, setAvatarError] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Account Form states
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // Preference Settings
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('pref-theme-mode') || 'system');
  const [themeColor, setThemeColor] = useState(() => localStorage.getItem('pref-theme-color') || 'teal-navy');
  const [cardFont, setCardFont] = useState(() => localStorage.getItem('pref-card-font') || 'sans');
  const [emojiStyle, setEmojiStyle] = useState(() => localStorage.getItem('pref-emoji-style') || 'unicode');
  
  // Study Behavior Settings
  const [dailyGoalType, setDailyGoalType] = useState(() => localStorage.getItem('pref-daily-goal-type') || 'time');
  const [dailyGoalValue, setDailyGoalValue] = useState(() => localStorage.getItem('pref-daily-goal-value') || '15');
  const [autoplayDuration, setAutoplayDuration] = useState(() => localStorage.getItem('pref-autoplay-duration') || '5');
  const [playAudioOnFlip, setPlayAudioOnFlip] = useState(() => localStorage.getItem('pref-play-audio-on-flip') === 'true');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Sync user values
  useEffect(() => {
    if (user) {
      setUsername(user.username || '');
      setEmail(user.email || '');
      setDisplayName(user.displayName || user.username || '');
      setAvatar(user.avatar || '');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setError('');
    }
  }, [user]);

  useEffect(() => {
    setAvatarError(false);
  }, [avatar]);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Only image files are allowed');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be smaller than 5MB');
      return;
    }

    setUploading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/avatar/upload-url', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to get upload URL');
      }

      const { uploadUrl, publicUrl } = await response.json();

      const uploadResponse = await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': file.type
        }
      });

      if (!uploadResponse.ok) {
        throw new Error('Failed to upload image to MinIO');
      }

      setAvatar(publicUrl);
      showToast('Image uploaded successfully! Remember to save changes.', 'success');
    } catch (err) {
      setError(err.message || 'Failed to upload profile picture');
    } finally {
      setUploading(false);
    }
  };

  // Sync Theme Mode
  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      let resolvedTheme = themeMode;
      if (themeMode === 'system') {
        const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        resolvedTheme = systemDark ? 'dark' : 'light';
      }
      root.setAttribute('data-theme', resolvedTheme);
    };

    applyTheme();
    localStorage.setItem('pref-theme-mode', themeMode);

    if (themeMode === 'system') {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => applyTheme();
      media.addEventListener('change', listener);
      return () => media.removeEventListener('change', listener);
    }
  }, [themeMode]);

  // Sync Theme Color Accent
  useEffect(() => {
    document.documentElement.setAttribute('data-color', themeColor);
    localStorage.setItem('pref-theme-color', themeColor);
  }, [themeColor]);

  // Sync Card Font
  useEffect(() => {
    const fontFamilies = {
      sans: "var(--font-family)",
      serif: "'Playfair Display', 'Georgia', serif, var(--emoji-font-family)",
      dyslexic: "'Comic Sans MS', 'Dyslexic-accessible sans', sans-serif, var(--emoji-font-family)",
      mono: "'Fira Code', 'Courier New', monospace, var(--emoji-font-family)"
    };
    document.documentElement.style.setProperty('--card-font-family', fontFamilies[cardFont] || fontFamilies.sans);
    localStorage.setItem('pref-card-font', cardFont);
  }, [cardFont]);

  // Sync Emoji Stack Style
  useEffect(() => {
    const emojiStacks = {
      unicode: 'var(--emoji-font-default)',
      android: '"Noto Color Emoji", var(--emoji-font-default)',
      ios: '"Apple Color Emoji Web", "Apple Color Emoji", var(--emoji-font-default)'
    };
    const stack = emojiStacks[emojiStyle] || emojiStacks.unicode;
    document.documentElement.style.setProperty('--emoji-font-family', stack);
    localStorage.setItem('pref-emoji-style', emojiStyle);
  }, [emojiStyle]);

  // Reset Daily Goal progress
  const resetDailyGoalProgress = () => {
    const nameKey = user?.username || 'default';
    const todayStr = getTodayDateString();
    localStorage.setItem(`study-time-${nameKey}-${todayStr}`, '0');
    localStorage.setItem(`cards-flipped-${nameKey}-${todayStr}`, '0');
    localStorage.removeItem(`last-flipped-card-id-${nameKey}-${todayStr}`);
    localStorage.removeItem(`fireworks-played-${nameKey}-${todayStr}`);
  };

  const handleDailyGoalTypeChange = (type) => {
    setDailyGoalType(type);
    localStorage.setItem('pref-daily-goal-type', type);
    const defaultValue = type === 'time' ? '15' : '16';
    setDailyGoalValue(defaultValue);
    localStorage.setItem('pref-daily-goal-value', defaultValue);
    resetDailyGoalProgress();
    showToast('Daily goal progress has been reset', 'warning');
  };

  const handleDailyGoalValueChange = (value) => {
    setDailyGoalValue(value);
    localStorage.setItem('pref-daily-goal-value', value);
    resetDailyGoalProgress();
    showToast('Daily goal progress has been reset', 'warning');
  };

  // Submit Profile Changes
  const handleProfileTabSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await updateProfile(
        user.username,
        user.email,
        displayName,
        null,
        null,
        avatar
      );
      showToast('Profile updated successfully!', 'success');
    } catch (err) {
      setError(err.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  // Submit Account Changes
  const handleAccountTabSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (newPassword && newPassword !== confirmNewPassword) {
      setError('New passwords do not match');
      return;
    }

    if (newPassword && newPassword.length < 8) {
      setError('New password must be at least 8 characters long');
      return;
    }

    const isSensitiveChange =
      username !== user.username ||
      email !== user.email ||
      (newPassword && newPassword.length > 0);

    if (isSensitiveChange && !currentPassword) {
      setError('Current password is required to change username, email, or password');
      return;
    }

    setLoading(true);
    try {
      await updateProfile(
        username,
        email,
        user.displayName || user.username,
        currentPassword || null,
        newPassword || null
      );
      showToast('Account settings updated successfully!', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      setError(err.message || 'Failed to update account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dashboard">
      <Navbar />

      <main className="dashboard__content">
        <div className="settings-page">
          <h1 className="settings-title">Settings</h1>

          {/* Reddit-style Tabs */}
          <div className="settings-tabs">
            <button
              type="button"
              className={`settings-tab ${settingsTab === 'account' ? 'settings-tab--active' : ''}`}
              onClick={() => setSettingsTab('account')}
            >
              Account
            </button>
            <button
              type="button"
              className={`settings-tab ${settingsTab === 'profile' ? 'settings-tab--active' : ''}`}
              onClick={() => setSettingsTab('profile')}
            >
              Profile
            </button>
            <button
              type="button"
              className={`settings-tab ${settingsTab === 'study' ? 'settings-tab--active' : ''}`}
              onClick={() => setSettingsTab('study')}
            >
              Study
            </button>
            <button
              type="button"
              className={`settings-tab ${settingsTab === 'preferences' ? 'settings-tab--active' : ''}`}
              onClick={() => setSettingsTab('preferences')}
            >
              Preferences
            </button>
          </div>

          <div className="settings-content">
            {settingsTab === 'profile' && (
              <form onSubmit={handleProfileTabSubmit} className="settings-form">
                {error && <div className="settings-error">{error}</div>}

                {/* Profile Picture Section */}
                <div className="avatar-settings">
                  <div className="avatar-settings__header">
                    <div className="avatar-settings__preview" style={avatar && !avatarError && (avatar.startsWith('http://') || avatar.startsWith('https://') || avatar.startsWith('/')) ? { overflow: 'hidden', padding: 0 } : {}}>
                      {avatar && !avatarError ? (
                        (avatar.startsWith('http://') || avatar.startsWith('https://') || avatar.startsWith('/')) ? (
                          <img src={avatar} alt="Avatar Preview" onError={() => setAvatarError(true)} className="avatar-settings__preview-img" />
                        ) : (
                          avatar
                        )
                      ) : (
                        user ? (user.displayName || user.username).charAt(0).toUpperCase() : 'U'
                      )}
                    </div>
                    <div className="avatar-settings__info">
                      <span className="avatar-settings__title">Profile Picture</span>
                      <span className="avatar-settings__subtitle">Customize your avatar with an emoji or an image</span>
                    </div>
                  </div>

                  <div className="avatar-settings__emoji-section">
                    <span className="avatar-settings__section-title">Choose an Emoji</span>
                    <div className="avatar-settings__emoji-grid">
                      {['🦊', '🐱', '🐼', '🦁', '🐸', '🐵', '🦄', '🦖', '🍕', '🚀', '💡', '🎨', '🎭', '🎮', '🎸', '🏆'].map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          className={`avatar-settings__emoji-btn ${avatar === emoji ? 'active' : ''}`}
                          onClick={() => setAvatar(emoji)}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="avatar-settings__upload-section">
                    <span className="avatar-settings__section-title">Or upload your own picture</span>
                    <div className="avatar-settings__actions">
                      <label htmlFor="avatar-file-input" className="avatar-settings__upload-btn">
                        {uploading ? (
                          <>
                            <span className="spinner" style={{ marginRight: '8px', width: '14px', height: '14px' }} />
                            Uploading...
                          </>
                        ) : (
                          '📤 Choose File'
                        )}
                      </label>
                      <input
                        id="avatar-file-input"
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarUpload}
                        disabled={uploading}
                        style={{ display: 'none' }}
                      />
                      {avatar && (
                        <button
                          type="button"
                          className="avatar-settings__remove-btn"
                          onClick={() => setAvatar('')}
                        >
                          🗑️ Remove Picture
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label htmlFor="settings-displayName">Display Name</label>
                    <span style={{ fontSize: 'var(--font-xs)', color: (displayName || '').length >= 100 ? 'var(--accent-error)' : 'var(--text-muted)' }}>
                      {(displayName || '').length}/100
                    </span>
                  </div>
                  <input
                    id="settings-displayName"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your display name"
                    maxLength={100}
                  />
                </div>

                <div className="settings-actions">
                  <button
                    type="button"
                    className="btn-cancel"
                    onClick={() => navigate('/dashboard')}
                    disabled={loading}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-save"
                    disabled={loading}
                  >
                    {loading && <span className="spinner" style={{ marginRight: '8px' }} />}
                    {loading ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            )}

            {settingsTab === 'account' && (
              <form onSubmit={handleAccountTabSubmit} className="settings-form">
                {error && <div className="settings-error">{error}</div>}

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label htmlFor="settings-username">Username</label>
                    <span style={{ fontSize: 'var(--font-xs)', color: (username || '').length >= 50 ? 'var(--accent-error)' : 'var(--text-muted)' }}>
                      {(username || '').length}/50
                    </span>
                  </div>
                  <input
                    id="settings-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Your username"
                    required
                    minLength={3}
                    maxLength={50}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="settings-email">Email Address</label>
                  <input
                    id="settings-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                  />
                </div>

                <div className="dropdown__divider" style={{ margin: 'var(--space-4) 0' }} />

                <div className="settings-sec-notice">
                  Password validation is only required when changing your Username, Email, or Password.
                </div>

                <div className="form-group">
                  <label htmlFor="settings-currentPassword">Current Password</label>
                  <input
                    id="settings-currentPassword"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password to verify"
                    autoComplete="current-password"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="settings-newPassword">New Password <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(optional)</span></label>
                  <input
                    id="settings-newPassword"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 8 characters"
                    autoComplete="new-password"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="settings-confirmNewPassword">Confirm New Password</label>
                  <input
                    id="settings-confirmNewPassword"
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Repeat new password"
                    autoComplete="new-password"
                  />
                </div>

                <div className="settings-actions">
                  <button
                    type="button"
                    className="btn-cancel"
                    onClick={() => navigate('/dashboard')}
                    disabled={loading}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-save"
                    disabled={loading}
                  >
                    {loading && <span className="spinner" style={{ marginRight: '8px' }} />}
                    {loading ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            )}

            {settingsTab === 'study' && (
              <div className="settings-form">
                <h3 className="settings-form-heading">Daily Goal</h3>

                <div className="settings-sec-notice">
                  ⚠️ Changing either of these settings will reset your current daily goal
                </div>

                <div className="form-group">
                  <label>Goal Type</label>
                  <div className="theme-modes-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--space-2)' }}>
                    <button
                      type="button"
                      className={`btn-preference-option ${dailyGoalType === 'time' ? 'active' : ''}`}
                      onClick={() => handleDailyGoalTypeChange('time')}
                    >
                      ⏱️ Study Time
                    </button>
                    <button
                      type="button"
                      className={`btn-preference-option ${dailyGoalType === 'cards' ? 'active' : ''}`}
                      onClick={() => handleDailyGoalTypeChange('cards')}
                    >
                      🃏 Number of Cards
                    </button>
                  </div>
                </div>

                {dailyGoalType === 'time' ? (
                  <div className="form-group animate-fade-in">
                    <label htmlFor="study-duration-goal">Daily Duration Goal</label>
                    <select
                      id="study-duration-goal"
                      value={dailyGoalValue}
                      onChange={(e) => handleDailyGoalValueChange(e.target.value)}
                      className="modal-select settings-select"
                    >
                      <option value="5">5 Minutes</option>
                      <option value="10">10 Minutes</option>
                      <option value="15">15 Minutes</option>
                      <option value="30">30 Minutes</option>
                      <option value="60">1 Hour</option>
                    </select>
                  </div>
                ) : (
                  <div className="form-group animate-fade-in">
                    <label htmlFor="study-cards-goal">Daily Cards Goal</label>
                    <select
                      id="study-cards-goal"
                      value={dailyGoalValue}
                      onChange={(e) => handleDailyGoalValueChange(e.target.value)}
                      className="modal-select settings-select"
                    >
                      <option value="4">4 Cards</option>
                      <option value="8">8 Cards</option>
                      <option value="16">16 Cards</option>
                      <option value="32">32 Cards</option>
                      <option value="64">64 Cards</option>
                    </select>
                  </div>
                )}

                <h3 className="settings-form-heading" style={{ marginTop: 'var(--space-6)' }}>Behavior</h3>
                <div className="form-group">
                  <label htmlFor="autoplay-duration">Autoplay duration between cards</label>
                  <select
                    id="autoplay-duration"
                    value={autoplayDuration}
                    onChange={(e) => {
                      setAutoplayDuration(e.target.value);
                      localStorage.setItem('pref-autoplay-duration', e.target.value);
                    }}
                    className="modal-select settings-select"
                  >
                    <option value="5">5 seconds</option>
                    <option value="15">15 seconds</option>
                    <option value="30">30 seconds</option>
                    <option value="60">1 minute</option>
                  </select>
                </div>

                <div className="form-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 'var(--space-4)' }}>
                  <label
                    htmlFor="play-audio-on-flip"
                    style={{
                      margin: 0,
                      cursor: 'pointer',
                      userSelect: 'none',
                      WebkitUserSelect: 'none',
                      msUserSelect: 'none',
                      MozUserSelect: 'none'
                    }}
                  >
                    Play audio annotation on flip
                  </label>
                  <label className="switch" style={{ margin: 0 }}>
                    <input
                      type="checkbox"
                      id="play-audio-on-flip"
                      checked={playAudioOnFlip}
                      onChange={(e) => {
                        const nextVal = e.target.checked;
                        setPlayAudioOnFlip(nextVal);
                        localStorage.setItem('pref-play-audio-on-flip', nextVal.toString());
                      }}
                    />
                    <span className="slider round"></span>
                  </label>
                </div>
              </div>
            )}

            {settingsTab === 'preferences' && (
              <div className="settings-form">
                <div className="form-group">
                  <label>Theme Mode</label>
                  <div className="theme-modes-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-2)' }}>
                    <button
                      className={`btn-preference-option ${themeMode === 'light' ? 'active' : ''}`}
                      onClick={() => setThemeMode('light')}
                    >
                      ☀️ Light
                    </button>
                    <button
                      className={`btn-preference-option ${themeMode === 'dark' ? 'active' : ''}`}
                      onClick={() => setThemeMode('dark')}
                    >
                      🌙 Dark
                    </button>
                    <button
                      className={`btn-preference-option ${themeMode === 'system' ? 'active' : ''}`}
                      onClick={() => setThemeMode('system')}
                    >
                      💻 System
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label>Theme Accent Color</label>
                  <div className="theme-colors-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 'var(--space-2)' }}>
                    <button
                      className={`btn-color-dot color-teal-navy ${themeColor === 'teal-navy' ? 'active' : ''}`}
                      onClick={() => setThemeColor('teal-navy')}
                      title="Teal Navy"
                      style={{ backgroundColor: 'rgb(108, 187, 175)', height: '40px', borderRadius: 'var(--radius-md)', border: '2px solid transparent' }}
                    />
                    <button
                      className={`btn-color-dot color-blue ${themeColor === 'blue' ? 'active' : ''}`}
                      onClick={() => setThemeColor('blue')}
                      title="Default Blue"
                      style={{ backgroundColor: '#1976d2', height: '40px', borderRadius: 'var(--radius-md)', border: '2px solid transparent' }}
                    />
                    <button
                      className={`btn-color-dot color-purple ${themeColor === 'purple' ? 'active' : ''}`}
                      onClick={() => setThemeColor('purple')}
                      title="Amethyst Purple"
                      style={{ backgroundColor: '#9c27b0', height: '40px', borderRadius: 'var(--radius-md)', border: '2px solid transparent' }}
                    />
                    <button
                      className={`btn-color-dot color-green ${themeColor === 'green' ? 'active' : ''}`}
                      onClick={() => setThemeColor('green')}
                      title="Emerald Green"
                      style={{ backgroundColor: '#2e7d32', height: '40px', borderRadius: 'var(--radius-md)', border: '2px solid transparent' }}
                    />
                    <button
                      className={`btn-color-dot color-orange ${themeColor === 'orange' ? 'active' : ''}`}
                      onClick={() => setThemeColor('orange')}
                      title="Sunset Orange"
                      style={{ backgroundColor: '#e65100', height: '40px', borderRadius: 'var(--radius-md)', border: '2px solid transparent' }}
                    />
                    <button
                      className={`btn-color-dot color-hc ${themeColor === 'high-contrast' ? 'active' : ''}`}
                      onClick={() => setThemeColor('high-contrast')}
                      title="High Contrast Accessibility"
                      style={{ backgroundColor: '#000000', height: '40px', borderRadius: 'var(--radius-md)', border: '2px solid #ffffff', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'var(--font-xs)', fontWeight: 'bold' }}
                    >
                      HC
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label>Card Text Font</label>
                  <div className="theme-fonts-grid" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 'var(--space-2)' }}>
                    <button
                      className={`btn-preference-option text-left ${cardFont === 'sans' ? 'active' : ''}`}
                      onClick={() => setCardFont('sans')}
                      style={{ fontFamily: 'var(--font-family)', display: 'block', width: '100%', textAlign: 'left', padding: 'var(--space-2) var(--space-3)' }}
                    >
                      Standard Sans-Serif (Roboto/Inter)
                    </button>
                    <button
                      className={`btn-preference-option text-left ${cardFont === 'serif' ? 'active' : ''}`}
                      onClick={() => setCardFont('serif')}
                      style={{ fontFamily: 'Georgia, serif', display: 'block', width: '100%', textAlign: 'left', padding: 'var(--space-2) var(--space-3)' }}
                    >
                      Classic Serif (Georgia/Playfair)
                    </button>
                    <button
                      className={`btn-preference-option text-left ${cardFont === 'dyslexic' ? 'active' : ''}`}
                      onClick={() => setCardFont('dyslexic')}
                      style={{ fontFamily: '"Comic Sans MS", cursive', display: 'block', width: '100%', textAlign: 'left', padding: 'var(--space-2) var(--space-3)' }}
                    >
                      Dyslexic-Friendly (Comic Sans/Accessible)
                    </button>
                    <button
                      className={`btn-preference-option text-left ${cardFont === 'mono' ? 'active' : ''}`}
                      onClick={() => setCardFont('mono')}
                      style={{ fontFamily: 'monospace', display: 'block', width: '100%', textAlign: 'left', padding: 'var(--space-2) var(--space-3)' }}
                    >
                      Monospace (Fira Code/Courier)
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label>Emoji Style</label>
                  <div className="theme-emoji-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-2)' }}>
                    <button
                      className={`btn-preference-option ${emojiStyle === 'unicode' ? 'active' : ''}`}
                      onClick={() => setEmojiStyle('unicode')}
                    >
                      💻 Unicode
                    </button>
                    <button
                      className={`btn-preference-option ${emojiStyle === 'android' ? 'active' : ''}`}
                      onClick={() => setEmojiStyle('android')}
                    >
                      🤖 Android
                    </button>
                    <button
                      className={`btn-preference-option ${emojiStyle === 'ios' ? 'active' : ''}`}
                      onClick={() => setEmojiStyle('ios')}
                    >
                      🍏 iOS
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
