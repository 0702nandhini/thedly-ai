import { Headphones, Laptop, Smartphone, Watch } from 'lucide-react';

export const inr = (n) => (n == null ? '—' : `₹${Number(n).toLocaleString('en-IN')}`);

export const shortDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
export const longDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
export function timeAgo(iso) {
  const mins = Math.round((new Date(iso) - Date.now()) / 60000);
  if (Math.abs(mins) < 60) return rtf.format(mins, 'minute');
  if (Math.abs(mins) < 1440) return rtf.format(Math.round(mins / 60), 'hour');
  return rtf.format(Math.round(mins / 1440), 'day');
}

export const PLATFORMS = {
  amazon: { name: 'Amazon', color: '#ff9900' },
  flipkart: { name: 'Flipkart', color: '#2874f0' },
  myntra: { name: 'Myntra', color: '#ff3f6c' },
  reliance: { name: 'Reliance Digital', color: '#c8102e' },
};

/** `tone` is the pastel backdrop used for the category's tiles and cards. */
export const CATEGORIES = {
  Smartphones: { icon: Smartphone, tone: 'bg-peach', blob: 'text-blush', priorities: ['Camera', 'Battery life', 'Gaming', 'Display', 'Compact size', 'Fast charging'] },
  Laptops: { icon: Laptop, tone: 'bg-[#d9f2ee]', blob: 'text-mint', priorities: ['Performance', 'Battery life', 'Portability', 'Gaming', 'Display', 'Build quality'] },
  Audio: { icon: Headphones, tone: 'bg-butter', blob: 'text-apricot/60', priorities: ['Noise cancellation', 'Battery life', 'Sound quality', 'Calls', 'Comfort', 'Value'] },
  Smartwatches: { icon: Watch, tone: 'bg-[#f3e3f0]', blob: 'text-[#e6c3de]', priorities: ['Fitness tracking', 'Battery life', 'GPS', 'Health sensors', 'Style', 'Calling'] },
};
export const categoryOf = (name) => CATEGORIES[name] ?? { icon: Smartphone, tone: 'bg-sand', blob: 'text-peach', priorities: [] };

/** Cloudinary delivery URL: auto format/quality, resized to `width` px. */
export const cloudinary = (url, width) => url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`);

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** `list` without `item` if it is there, or with it added. */
export const toggleItem = (list, item) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

/** When the catalog's store prices were captured. Update it together with the catalog. */
export const PRICES_CHECKED = '23 Dec 2026 to 2 Jan 2027';

/** Note for a listing whose price came from a web search, not from the store page itself. */
export const approxNote = ({ seen }) => seen && `Approx. price, found online ${longDate(seen)}`;

/** Listings of exactly this product, without other versions of it (`differs`, e.g. more storage), whose prices can't be compared. */
export const sameVersion = (listings) => listings.filter((l) => !l.differs);

export const TRENDING = ['iPhone 17', 'gaming laptop', 'noise cancelling earbuds', 'watch for running', 'camera phone under 50000'];
