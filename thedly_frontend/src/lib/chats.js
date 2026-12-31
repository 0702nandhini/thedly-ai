/** Saved conversations. They stay in this browser, separately for each account and for guests. */
const GUEST_KEY = 'thedly_chats';
const keyFor = (userId) => (userId ? `${GUEST_KEY}:${userId}` : GUEST_KEY);
export const MAX_CHATS = 30;

export function loadChats(userId) {
  try {
    const key = keyFor(userId);
    // Chats started as a guest move to the account on its first sign-in here.
    if (userId && !localStorage.getItem(key) && localStorage.getItem(GUEST_KEY)) {
      localStorage.setItem(key, localStorage.getItem(GUEST_KEY));
      localStorage.removeItem(GUEST_KEY);
    }
    return JSON.parse(localStorage.getItem(key) || '[]')
      .map((c) => ({ ...c, messages: c.messages.map((m) => (m.pending ? { ...m, pending: false, stopped: !m.error } : m)) }));
  } catch { return []; }
}

export function saveChats(userId, chats) {
  // When the browser's storage is full, keep the newest chats that fit.
  for (let count = MAX_CHATS; count >= 1; count = Math.floor(count / 2)) {
    try { return localStorage.setItem(keyFor(userId), JSON.stringify(chats.slice(0, count))); } catch { /* try fewer */ }
  }
  return undefined;
}

export const clearChats = (userId) => localStorage.removeItem(keyFor(userId));
