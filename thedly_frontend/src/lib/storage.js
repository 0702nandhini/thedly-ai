/** JSON values kept in the browser: for good in localStorage, or until the tab closes with `SESSION`. */
export const SESSION = 'sessionStorage';

export const stored = (key, fallback, area = 'localStorage') => {
  try { return JSON.parse(window[area].getItem(key) || 'null') ?? fallback; } catch { return fallback; }
};
export const persist = (key, value, area = 'localStorage') => {
  if (value == null) window[area].removeItem(key);
  else window[area].setItem(key, JSON.stringify(value));
};
