import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { api } from './api';
import { persist, SESSION, stored } from './storage';

/** GET `path` (skips when falsy). Returns { data, loading, error, reload }. */
export function useApi(path) {
  const [state, setState] = useState({ data: null, loading: Boolean(path), error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!path) return setState({ data: null, loading: false, error: null });
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    api(path)
      .then((data) => alive && setState({ data, loading: false, error: null }))
      .catch((e) => alive && setState({ data: null, loading: false, error: e.message }));
    return () => { alive = false; };
  }, [path, tick]);

  return { ...state, reload: useCallback(() => setTick((t) => t + 1), []) };
}

/** useState that survives leaving the page (and a reload) until the tab is closed. */
export function useSessionState(key, initial) {
  const [value, setValue] = useState(() => stored(key, initial, SESSION));
  useEffect(() => persist(key, value, SESSION), [key, value]);
  return [value, setValue];
}

/** Unique id that is safe inside an SVG `url(#…)`. */
export const useSvgId = () => useId().replace(/[^\w-]/g, '');

/** Calls `onClose` on outside click or Escape while `active`. */
export function useDismiss(ref, active, onClose) {
  useEffect(() => {
    if (!active) return undefined;
    const onPointer = (e) => ref.current && !ref.current.contains(e.target) && onClose();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, active, onClose]);
}

export function useScrolled(offset = 12) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > offset);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [offset]);
  return scrolled;
}

export function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export const PHONE = '(max-width: 639px)'; // below Tailwind's `sm`

/** Live media query, e.g. useMediaQuery(PHONE). */
export function useMediaQuery(query) {
  const subscribe = useCallback((notify) => {
    const media = window.matchMedia(query);
    media.addEventListener('change', notify);
    return () => media.removeEventListener('change', notify);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}

/** Keeps the page still behind a sheet or dialog while `active`. */
export function useScrollLock(active) {
  useEffect(() => {
    if (!active) return undefined;
    const { style } = document.documentElement;
    Object.assign(style, { overflow: 'hidden', scrollbarGutter: 'stable' });
    return () => { Object.assign(style, { overflow: '', scrollbarGutter: '' }); };
  }, [active]);
}

/** Fits `ref` (position: fixed) to the visible part of the screen while `active`, so the phone keyboard never covers it. */
export function useFitScreen(ref, active) {
  useLayoutEffect(() => {
    const el = ref.current;
    const view = window.visualViewport;
    if (!active || !view) return undefined;
    const fit = () => {
      if (view.scale > 1.01) return; // zoomed in by the reader, not made smaller by the keyboard
      Object.assign(el.style, { top: `${view.offsetTop}px`, height: `${view.height}px` });
    };
    fit();
    view.addEventListener('resize', fit);
    view.addEventListener('scroll', fit);
    return () => {
      view.removeEventListener('resize', fit);
      view.removeEventListener('scroll', fit);
      Object.assign(el.style, { top: '', height: '' });
    };
  }, [ref, active]);
}

/**
 * Slowly moves a sideways-scrolling strip in an endless loop. Its items must be rendered twice.
 * Touching, scrolling or tabbing into it hands over control for a moment; it rests while off-screen.
 */
export function useDrift(ref, speed = 32) {
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let frame;
    let last = 0;
    let position = 0;
    let resumeAt = 0;
    const step = (now) => {
      const loop = el.children[el.children.length / 2].offsetLeft - el.children[0].offsetLeft;
      if (now < resumeAt) position = el.scrollLeft;
      else if (el.scrollWidth - el.clientWidth > loop) {
        position = (position + (speed * Math.min(now - last, 50)) / 1000) % loop;
        el.scrollLeft = position;
      }
      last = now;
      frame = requestAnimationFrame(step);
    };
    const visible = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(step);
    });
    visible.observe(el);
    const hold = () => { resumeAt = performance.now() + 2500; };
    const events = ['pointerdown', 'pointermove', 'touchmove', 'touchend', 'wheel', 'focusin'];
    events.forEach((name) => el.addEventListener(name, hold, { passive: true }));
    return () => {
      cancelAnimationFrame(frame);
      visible.disconnect();
      events.forEach((name) => el.removeEventListener(name, hold));
    };
  }, [ref, speed]);
}

/** New pages open at the top; Back returns to where you were. Changing filters or tabs (a replace) stays put. */
export function useScrollMemory() {
  const { key, pathname } = useLocation();
  const type = useNavigationType();
  const positions = useRef({});
  const page = useRef(null);

  useEffect(() => {
    const samePage = page.current === pathname;
    page.current = pathname;
    const save = () => { positions.current[key] = window.scrollY; };
    const target = (type === 'POP' && positions.current[key]) || 0;
    const jump = (top) => window.scrollTo({ top, behavior: 'instant' });
    let stop = () => {};

    window.history.scrollRestoration = 'manual';
    if (!target && !(samePage && type === 'REPLACE')) jump(0);
    if (target) {
      // The page fills in as its data arrives: keep aiming for the old spot until the visitor takes over.
      const resized = new ResizeObserver(() => jump(target));
      const takeover = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
      const timer = setTimeout(() => stop(), 4000);
      stop = () => {
        clearTimeout(timer);
        resized.disconnect();
        takeover.forEach((name) => window.removeEventListener(name, stop));
      };
      resized.observe(document.body);
      takeover.forEach((name) => window.addEventListener(name, stop, { passive: true }));
    }
    window.addEventListener('scroll', save, { passive: true });
    return () => { stop(); window.removeEventListener('scroll', save); };
  }, [key, pathname, type]);
}
