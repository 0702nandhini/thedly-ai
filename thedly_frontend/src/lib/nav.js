import { Bell, Compass, Heart, History, LayoutDashboard, Scale, ShieldCheck, Target, UserRound } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import AIGlyph from '../components/AIGlyph';
import { persist, SESSION, stored } from './storage';

/** Primary navigation. The navbar, mobile dock, footer and command palette read it through `useNavLinks`. */
const NAV_LINKS = [
  { to: '/search', label: 'Explore', icon: Compass, hint: 'Browse every product' },
  { to: '/compare', label: 'Compare', icon: Scale, hint: 'Face-off with an AI verdict' },
  { to: '/finder', label: 'Finder', icon: Target, hint: 'Budget in, best match out' },
  { to: '/assistant', label: 'Ask AI', icon: AIGlyph, hint: 'Chat with the shopping assistant' },
];

/** Profile sections — `key` is the ?tab= value on /account. */
export const ACCOUNT_SECTIONS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'wishlist', label: 'Wishlist', icon: Heart },
  { key: 'alerts', label: 'Price alerts', icon: Bell },
  { key: 'history', label: 'Searches', icon: History },
  { key: 'profile', label: 'Personal info', icon: UserRound },
  { key: 'security', label: 'Security', icon: ShieldCheck },
];

export const accountPath = (key) => `/account?tab=${key}`;
/** Search page link, e.g. searchPath({ q: 'iPhone 17' }) or searchPath({ category: 'Audio' }). */
export const searchPath = (params) => `/search?${new URLSearchParams(params)}`;

const EXPLORE_KEY = 'thedly_explore';
export const rememberExplore = (params) => persist(EXPLORE_KEY, params.toString(), SESSION);

/** The search page as the visitor last left it, filters included. With `category`, only if that was the category on show. */
export function explorePath(category) {
  const last = stored(EXPLORE_KEY, '', SESSION);
  if (category && new URLSearchParams(last).get('category') !== category) return searchPath({ category });
  return last ? `/search?${last}` : '/search';
}

/** NAV_LINKS, with Explore leading back to the last filters. On the search page itself it opens the full catalog. */
export function useNavLinks() {
  const { pathname } = useLocation();
  return NAV_LINKS.map((link) => (link.to === '/search' && pathname !== '/search' ? { ...link, to: explorePath() } : link));
}
