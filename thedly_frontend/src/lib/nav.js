import { Bell, Compass, Heart, History, LayoutDashboard, Scale, ShieldCheck, Target, UserRound } from 'lucide-react';
import AIGlyph from '../components/AIGlyph';

/** Primary navigation, shared by the navbar, mobile dock, footer and command palette. */
export const NAV_LINKS = [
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
