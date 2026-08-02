/**
 * Browser Notifications Manager for FlashCardence
 * 
 * Handles:
 * 1. Dynamic Favicon Badge (Canvas-rendered red notification dot/count badge on the tab icon)
 * 2. Document Title Badging ("(3) Cardence — Social Flashcards with Voice")
 * 3. HTML5 Web Desktop Notifications
 */

let originalTitle = '';
let baseFaviconImage = null;

/**
 * Request permission for native browser desktop notifications.
 */
export const requestNotificationPermission = () => {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }
};

/**
 * Send a native browser desktop notification if permission is granted.
 * @param {string} title - Notification title
 * @param {string} body - Notification message body
 */
export const sendDesktopNotification = (title, body) => {
  if (!('Notification' in window)) return;

  if (Notification.permission === 'granted') {
    try {
      const notification = new Notification(title, {
        body,
        icon: '/favicon.ico',
        tag: 'cardence-notification',
      });
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
    } catch (e) {
      // Ignore notification creation errors
    }
  }
};

/**
 * Update the browser tab title and favicon badge according to the unread count.
 * @param {number} count - Unread notification count
 */
export const updateTabBadge = (count) => {
  // Store original title if not set yet
  if (!originalTitle) {
    const titleWithoutBadge = document.title.replace(/^\(\d+\)\s*/, '');
    originalTitle = titleWithoutBadge || 'Cardence — Social Flashcards with Voice';
  }

  // 1. Document Title Badge
  if (count > 0) {
    document.title = `(${count}) ${originalTitle}`;
  } else {
    document.title = originalTitle;
  }

  // 2. Favicon Badge
  drawFaviconBadge(count);
};

/**
 * Draw a red notification badge overlay on the browser tab favicon.
 * @param {number} count - Badge number (0 removes badge)
 */
const drawFaviconBadge = (count) => {
  const faviconLink =
    document.querySelector("link[rel*='icon']") ||
    document.querySelector("link[rel='shortcut icon']");
  if (!faviconLink) return;

  const renderBadgeOnImage = (img) => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 32;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Clear canvas and draw base favicon
      ctx.clearRect(0, 0, 32, 32);
      ctx.drawImage(img, 0, 0, 32, 32);

      if (count > 0) {
        // Solid red notification dot at top-right (no outline)
        const radius = 4.8;
        const cx = 32 - 5.2;
        const cy = 5.2;

        // Solid Red notification dot fill
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
        ctx.fillStyle = '#ff3b30';
        ctx.fill();
      }

      faviconLink.href = canvas.toDataURL('image/png');
    } catch (e) {
      // Fallback if canvas manipulation is blocked
    }
  };

  if (baseFaviconImage) {
    renderBadgeOnImage(baseFaviconImage);
  } else {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = '/favicon.ico?v=1';
    img.onload = () => {
      baseFaviconImage = img;
      renderBadgeOnImage(img);
    };
  }
};
