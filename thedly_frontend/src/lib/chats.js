/**
 * Conversations. Signed-in people keep theirs in this browser, separately for each account.
 * A guest's chat is never stored: it stays in memory, so it survives opening a product but not closing or reloading the page.
 */
const PREFIX = 'thedly_chats';
export const MAX_CHATS = 30;
export const chatsKey = (userId) => `${PREFIX}:${userId}`;

let guestChats = [];

/** A chat whose unfinished reply is marked as stopped, for when nothing is streaming into it any more. */
export const settled = (chat) => ({
  ...chat, messages: chat.messages.map((m) => (m.pending ? { ...m, pending: false, stopped: !m.error } : m)),
});

export function loadChats(userId) {
  try {
    localStorage.removeItem(PREFIX); // earlier versions stored guest chats here
    if (!userId) return guestChats.map(settled);
    const chats = JSON.parse(localStorage.getItem(chatsKey(userId)) || '[]');
    if (guestChats.length) { // the guest has just signed in: their chat moves to the account
      chats.unshift(...guestChats);
      guestChats = [];
      saveChats(userId, chats);
    }
    return chats.map(settled);
  } catch { return []; }
}

export function saveChats(userId, chats) {
  if (!userId) {
    guestChats = chats;
    return;
  }
  // When the browser's storage is full, keep the newest chats that fit.
  for (let count = MAX_CHATS; count >= 1; count = Math.floor(count / 2)) {
    try {
      localStorage.setItem(chatsKey(userId), JSON.stringify(chats.slice(0, count)));
      return;
    } catch { /* try fewer */ }
  }
}

export const clearChats = (userId) => localStorage.removeItem(chatsKey(userId));
