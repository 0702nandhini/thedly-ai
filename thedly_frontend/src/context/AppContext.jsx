import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { api, TOKEN_KEY } from '../lib/api';
import { persist, stored } from '../lib/storage';

const USER_KEY = 'thedly_user';
const COMPARE_KEY = 'thedly_compare';
const RECENT_KEY = 'thedly_recent';
const AppContext = createContext(null);

const CARD_FIELDS = ['id', 'name', 'brand', 'category', 'variant', 'image', 'rating', 'rating_count', 'lowest', 'listings', 'savings'];
const cardOf = (p) => Object.fromEntries(CARD_FIELDS.map((k) => [k, p[k]]));

export function AppProvider({ children }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(() => stored(USER_KEY, null));
  const [wishlist, setWishlist] = useState(() => new Set());
  const [compare, setCompare] = useState(() => stored(COMPARE_KEY, []));
  const [recent, setRecent] = useState(() => stored(RECENT_KEY, []).filter((p) => p.listings?.length > 1)); // drops cards saved before every product had two stores
  const [paletteOpen, setPaletteOpen] = useState(false);
  const signedIn = Boolean(user);

  useEffect(() => persist(USER_KEY, user), [user]);
  useEffect(() => persist(COMPARE_KEY, compare), [compare]);
  useEffect(() => persist(RECENT_KEY, recent), [recent]);

  // A product that has left the catalog would otherwise hold a compare slot for ever.
  useEffect(() => {
    const ids = compare.map((p) => p.id);
    if (!ids.length) return;
    api(`/products/compare?ids=${ids.join(',')}`)
      .then((found) => setCompare((list) => list.filter((p) => !ids.includes(p.id) || found.some((f) => f.id === p.id))))
      .catch(() => {});
  }, []); // once, when the site opens

  const signOut = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  /** Store a { token, user } session from sign-in, sign-up or a password change. */
  const signIn = useCallback(({ token, user: profile }) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser((u) => (u?.id === profile.id ? { ...u, ...profile } : profile)); // keep stats on re-issued sessions
  }, []);

  const updateUser = useCallback((changes) => setUser((u) => (u ? { ...u, ...changes } : u)), []);

  /** Pull the latest profile + stats from the server. */
  const refreshUser = useCallback(() => api('/auth/me').then(updateUser).catch(() => {}), [updateUser]);

  useEffect(() => {
    const onStorage = (e) => { if (!e.key || e.key === USER_KEY) setUser(stored(USER_KEY, null)); }; // signed in or out in another tab
    window.addEventListener('thedly:logout', signOut);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('thedly:logout', signOut);
      window.removeEventListener('storage', onStorage);
    };
  }, [signOut]);

  useEffect(() => {
    if (!signedIn) return setWishlist(new Set());
    refreshUser();
    api('/me/wishlist').then((items) => setWishlist(new Set(items.map((p) => p.id)))).catch(() => {});
  }, [signedIn, refreshUser]);

  const requireUser = useCallback((message) => {
    if (user) return true;
    toast(message, { action: { label: 'Sign in', onClick: () => navigate('/login') } });
    return false;
  }, [user, navigate]);

  const toggleWishlist = useCallback(async (product) => {
    if (!requireUser('Sign in to save products to your wishlist')) return;
    const saved = wishlist.has(product.id);
    const next = new Set(wishlist);
    saved ? next.delete(product.id) : next.add(product.id);
    setWishlist(next);
    try {
      await api(`/me/wishlist/${product.id}`, { method: saved ? 'DELETE' : 'POST' });
      toast.success(saved ? 'Removed from wishlist' : 'Saved to wishlist');
    } catch (e) {
      setWishlist(wishlist);
      toast.error(e.message);
    }
  }, [wishlist, requireUser]);

  const toggleCompare = useCallback((product) => {
    setCompare((list) => {
      if (list.some((p) => p.id === product.id)) return list.filter((p) => p.id !== product.id);
      if (list.length >= 3) {
        toast.error('You can compare up to 3 products');
        return list;
      }
      return [...list, { id: product.id, name: product.name, brand: product.brand, category: product.category, image: product.image }];
    });
  }, []);

  const addRecent = useCallback((product) => {
    setRecent((list) => [cardOf(product), ...list.filter((p) => p.id !== product.id)].slice(0, 8));
  }, []);

  const value = useMemo(() => ({
    user, signIn, signOut, updateUser, refreshUser, requireUser,
    wishlist, toggleWishlist,
    compare, toggleCompare, clearCompare: () => setCompare([]),
    recent, addRecent, clearRecent: () => setRecent([]),
    paletteOpen, setPaletteOpen,
  }), [user, signIn, signOut, updateUser, refreshUser, requireUser, wishlist, toggleWishlist, compare, toggleCompare, recent, addRecent, paletteOpen]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
