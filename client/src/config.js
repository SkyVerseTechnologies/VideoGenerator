/**
 * Centralized API Configuration for Video Generator Frontend.
 * Local development configuration (port 5000).
 */

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const getFullUrl = (path) => {
  if (!path) return '';
  if (typeof path !== 'string') return path;

  if (
    path.startsWith('http://') ||
    path.startsWith('https://')
  ) {
    return path;
  }

  return `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
};
