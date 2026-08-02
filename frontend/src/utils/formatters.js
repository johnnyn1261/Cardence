/**
 * Shared utility functions used across the FlashCardence frontend.
 * Extracted to eliminate duplication across pages and components.
 */

/**
 * Convert text to a URL-friendly slug.
 * @param {string} text - The text to slugify
 * @returns {string} URL-safe slug
 */
export const slugify = (text) => {
  if (!text) return '';
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
};

/**
 * Check if a string is a URL (http, https, or root-relative path).
 * @param {string} str - The string to check
 * @returns {boolean} True if the string is a URL
 */
export const isUrl = (str) => {
  if (!str) return false;
  return str.startsWith('http://') || str.startsWith('https://') || str.startsWith('/');
};

/**
 * Get today's date as a YYYY-MM-DD string.
 * @returns {string} Today's date formatted as YYYY-MM-DD
 */
export const getTodayDateString = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Format a duration in seconds to MM:SS display string.
 * @param {number} seconds - Duration in seconds
 * @returns {string} Formatted duration as MM:SS
 */
export const formatDuration = (seconds) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};
