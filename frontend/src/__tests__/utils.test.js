import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  slugify,
  isUrl,
  getTodayDateString,
  formatDuration
} from '../utils/formatters';
import {
  requestNotificationPermission,
  sendDesktopNotification,
  updateTabBadge
} from '../utils/browserNotifications';

describe('formatters utilities', () => {
  describe('slugify', () => {
    it('returns empty string for falsy inputs', () => {
      expect(slugify('')).toBe('');
      expect(slugify(null)).toBe('');
      expect(slugify(undefined)).toBe('');
    });

    it('converts text to lowercase URL-safe slug', () => {
      expect(slugify('Hello World')).toBe('hello-world');
      expect(slugify('  Multiple   Spaces  ')).toBe('multiple-spaces');
      expect(slugify('Special!@#$%^&*()Characters')).toBe('specialcharacters');
      expect(slugify('Dash--And---Dashes')).toBe('dash-and-dashes');
      expect(slugify(12345)).toBe('12345');
    });
  });

  describe('isUrl', () => {
    it('returns false for falsy inputs', () => {
      expect(isUrl('')).toBe(false);
      expect(isUrl(null)).toBe(false);
      expect(isUrl(undefined)).toBe(false);
    });

    it('returns true for http, https, and root-relative paths', () => {
      expect(isUrl('http://example.com')).toBe(true);
      expect(isUrl('https://example.com/avatar.png')).toBe(true);
      expect(isUrl('/uploads/avatar.png')).toBe(true);
    });

    it('returns false for emojis or plain strings', () => {
      expect(isUrl('🦊')).toBe(false);
      expect(isUrl('avatar.png')).toBe(false);
      expect(isUrl('ftp://files.com')).toBe(false);
    });
  });

  describe('getTodayDateString', () => {
    it('returns today formatted as YYYY-MM-DD', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 0, 5)); // Jan 5, 2026
      expect(getTodayDateString()).toBe('2026-01-05');

      vi.setSystemTime(new Date(2026, 11, 25)); // Dec 25, 2026
      expect(getTodayDateString()).toBe('2026-12-25');
      vi.useRealTimers();
    });
  });

  describe('formatDuration', () => {
    it('formats seconds into MM:SS with zero padding', () => {
      expect(formatDuration(0)).toBe('00:00');
      expect(formatDuration(9)).toBe('00:09');
      expect(formatDuration(60)).toBe('01:00');
      expect(formatDuration(125)).toBe('02:05');
      expect(formatDuration(600)).toBe('10:00');
    });
  });
});

describe('browserNotifications utilities', () => {
  const originalNotification = window.Notification;
  let faviconLink;

  beforeEach(() => {
    document.title = 'Cardence — Social Flashcards with Voice';
    faviconLink = document.createElement('link');
    faviconLink.rel = 'icon';
    faviconLink.href = '/favicon.ico';
    document.head.appendChild(faviconLink);
  });

  afterEach(() => {
    window.Notification = originalNotification;
    if (faviconLink && faviconLink.parentNode) {
      faviconLink.parentNode.removeChild(faviconLink);
    }
    vi.restoreAllMocks();
  });

  describe('requestNotificationPermission', () => {
    it('requests permission when Notification is in window and permission is default', () => {
      const requestPermissionMock = vi.fn(() => Promise.resolve('granted'));
      window.Notification = {
        permission: 'default',
        requestPermission: requestPermissionMock
      };

      requestNotificationPermission();
      expect(requestPermissionMock).toHaveBeenCalledTimes(1);
    });

    it('handles rejected requestPermission gracefully', () => {
      const requestPermissionMock = vi.fn(() => Promise.reject(new Error('Rejected')));
      window.Notification = {
        permission: 'default',
        requestPermission: requestPermissionMock
      };

      expect(() => requestNotificationPermission()).not.toThrow();
    });

    it('does not request permission when already granted or denied', () => {
      const requestPermissionMock = vi.fn();
      window.Notification = {
        permission: 'granted',
        requestPermission: requestPermissionMock
      };

      requestNotificationPermission();
      expect(requestPermissionMock).not.toHaveBeenCalled();

      window.Notification.permission = 'denied';
      requestNotificationPermission();
      expect(requestPermissionMock).not.toHaveBeenCalled();
    });

    it('does nothing if Notification is not supported in window', () => {
      delete window.Notification;
      expect(() => requestNotificationPermission()).not.toThrow();
    });
  });

  describe('sendDesktopNotification', () => {
    it('does nothing if Notification is not in window', () => {
      delete window.Notification;
      expect(() => sendDesktopNotification('Title', 'Body')).not.toThrow();
    });

    it('does not create notification when permission is not granted', () => {
      const mockConstructor = vi.fn();
      mockConstructor.permission = 'denied';
      window.Notification = mockConstructor;

      sendDesktopNotification('Title', 'Body');
      expect(mockConstructor).not.toHaveBeenCalled();
    });

    it('creates notification and handles onclick when permission is granted', () => {
      let createdInstance = null;
      const closeMock = vi.fn();
      const focusSpy = vi.spyOn(window, 'focus').mockImplementation(() => {});

      function MockNotification(title, options) {
        this.title = title;
        this.options = options;
        this.close = closeMock;
        createdInstance = this;
      }
      MockNotification.permission = 'granted';
      window.Notification = MockNotification;

      sendDesktopNotification('Test Title', 'Test Body');
      expect(createdInstance).not.toBeNull();
      expect(createdInstance.title).toBe('Test Title');
      expect(createdInstance.options).toEqual({
        body: 'Test Body',
        icon: '/favicon.ico',
        tag: 'cardence-notification'
      });

      // Trigger onclick handler
      createdInstance.onclick();
      expect(focusSpy).toHaveBeenCalled();
      expect(closeMock).toHaveBeenCalled();
    });

    it('ignores errors thrown by Notification constructor', () => {
      function ThrowingNotification() {
        throw new Error('Notification blocked');
      }
      ThrowingNotification.permission = 'granted';
      window.Notification = ThrowingNotification;

      expect(() => sendDesktopNotification('Test', 'Body')).not.toThrow();
    });
  });

  describe('updateTabBadge', () => {
    it('updates document.title and draws favicon badge when count > 0 and resets when 0', () => {
      const mockCtx = {
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        beginPath: vi.fn(),
        arc: vi.fn(),
        fill: vi.fn(),
        fillStyle: ''
      };
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx);
      vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,badge');

      // Mock Image so onload triggers immediately
      const OriginalImage = window.Image;
      window.Image = class {
        constructor() {
          setTimeout(() => {
            if (this.onload) this.onload();
          }, 0);
        }
      };

      updateTabBadge(3);
      expect(document.title).toBe('(3) Cardence — Social Flashcards with Voice');

      // Trigger onload if synchronous or wait
      window.Image = OriginalImage;

      updateTabBadge(0);
      expect(document.title).toBe('Cardence — Social Flashcards with Voice');
    });

    it('executes Image.onload and reuses cached baseFaviconImage on subsequent calls', () => {
      const mockCtx = {
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        beginPath: vi.fn(),
        arc: vi.fn(),
        fill: vi.fn(),
        fillStyle: ''
      };
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx);
      vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,mock');

      let capturedImage = null;
      const OriginalImage = window.Image;
      window.Image = class {
        constructor() {
          capturedImage = this;
        }
      };

      updateTabBadge(5);
      expect(document.title).toContain('(5)');
      if (capturedImage && capturedImage.onload) {
        capturedImage.onload();
      }
      expect(mockCtx.drawImage).toHaveBeenCalled();
      expect(mockCtx.arc).toHaveBeenCalled();
      expect(faviconLink.href).toContain('data:image/png;base64,mock');

      // Now call with 0 to test cached baseFaviconImage branch and count === 0 branch
      updateTabBadge(0);
      expect(document.title).not.toContain('(5)');
      expect(mockCtx.clearRect).toHaveBeenCalled();

      window.Image = OriginalImage;
    });

    it('handles missing faviconLink and null canvas context gracefully', () => {
      if (faviconLink && faviconLink.parentNode) {
        faviconLink.parentNode.removeChild(faviconLink);
      }
      expect(() => updateTabBadge(2)).not.toThrow();
    });
  });
});
