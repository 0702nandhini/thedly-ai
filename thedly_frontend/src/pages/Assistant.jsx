import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown, ArrowUp, Check, Copy, CornerDownRight, History, Laptop, Maximize2, MessageSquarePlus, Mic, Minimize2, Pencil, RotateCcw, Scale,
  Smartphone, Square, ThumbsDown, ThumbsUp, Trash2, TrendingDown, Watch, X,
} from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import AIGlyph from '../components/AIGlyph';
import { Blob, DotPatch } from '../components/Decor';
import Markdown, { markdownToText } from '../components/Markdown';
import { MiniProduct } from '../components/ProductCard';
import Rail from '../components/Rail';
import { Button, Page, Script, Sheet, cx } from '../components/ui';
import VoiceBar from '../components/VoiceBar';
import { useApp } from '../context/AppContext';
import { streamApi } from '../lib/api';
import { MAX_CHATS, chatsKey, loadChats, saveChats, settled } from '../lib/chats';
import { PLATFORMS, PRICES_CHECKED, timeAgo } from '../lib/format';
import { PHONE, useFitScreen, useMediaQuery } from '../lib/hooks';
import { useVoice, voiceSupported } from '../lib/voice';

const MAX_INPUT = 1500;
const STATUS = ['Reading your question', 'Searching the catalog', 'Comparing store prices', 'Writing your answer'];
const STARTERS = [
  [Smartphone, 'Find a phone', 'Best camera phone under ₹50,000?'],
  [Laptop, 'Pick a laptop', 'Which laptop is best for college and coding?'],
  [Scale, 'Compare', 'Compare the top two ANC earbuds for me'],
  [Watch, 'Explain a spec', 'What should I look for in a running smartwatch?'],
];

const uid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
/** Last 10 turns for the API; must start with a user turn. */
function toPayload(history) {
  const msgs = history.filter((m) => m.content && !m.error).map(({ role, content }) => ({ role, content: content.slice(0, 5000) })).slice(-10);
  while (msgs[0]?.role === 'assistant') msgs.shift();
  return msgs;
}

/* ───────────────────────── Conversation state ───────────────────────── */

let lastOpenId = null; // the chat to come back to after opening a product; forgotten on reload

function useChats(userId) {
  const [chats, setChats] = useState(() => loadChats(userId));
  const [openId, setOpenId] = useState(lastOpenId);
  const [streaming, setStreaming] = useState(null);
  const running = useRef(null); // the reply being written: { chatId, controller }
  const active = chats.find((c) => c.id === openId);
  const activeId = active?.id ?? null;
  const messages = active?.messages ?? [];
  useEffect(() => { lastOpenId = openId; }, [openId]);

  // Save when a reply starts and ends, not on every streamed word, and when the page is closed or left.
  const latest = useRef(chats);
  const saved = useRef(chats);
  const savedFor = useRef(null);
  const save = useCallback(() => {
    if (saved.current === latest.current) return;
    saved.current = latest.current;
    saveChats(userId, latest.current);
  }, [userId]);
  useEffect(() => {
    latest.current = chats;
    if (streaming && savedFor.current === streaming) return;
    savedFor.current = streaming;
    save();
  }, [chats, streaming, save]);
  useEffect(() => {
    // Another tab saved: take over its chats, so that this one doesn't overwrite them.
    const onStorage = (e) => {
      if (!userId || e.key !== chatsKey(userId)) return;
      const stored = loadChats(userId);
      const writing = running.current?.chatId;
      if (!writing) saved.current = stored;
      setChats((mine) => (writing ? [...mine.filter((c) => c.id === writing), ...stored.filter((c) => c.id !== writing)] : stored));
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pagehide', save);
      save();
    };
  }, [userId, save]);

  // Stop streaming when the page is left (deferred, so StrictMode's dev remount doesn't cancel it).
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const task = running.current;
      setTimeout(() => { if (!mounted.current) task?.controller.abort(); });
    };
  }, []);

  const patchChat = useCallback((chatId, fn) => setChats((list) => list.map((c) => (c.id === chatId ? { ...c, ...fn(c) } : c))), []);
  const patchMessage = useCallback((chatId, msgId, change) => patchChat(chatId, (c) => ({
    messages: c.messages.map((m) => (m.id === msgId ? { ...m, ...(typeof change === 'function' ? change(m) : change) } : m)),
  })), [patchChat]);

  const run = useCallback(async (chatId, history) => {
    const reply = { id: uid(), role: 'assistant', content: '', pending: true };
    const task = { chatId, controller: new AbortController() };
    running.current = task;
    setStreaming(reply.id);
    setChats((list) => { // the chat in use moves to the top
      const chat = list.find((c) => c.id === chatId);
      return [{ ...chat, messages: [...history, reply], updated: Date.now() }, ...list.filter((c) => c !== chat)];
    });
    let finished = false;
    try {
      await streamApi('/ai/chat', { messages: toPayload(history) }, {
        signal: task.controller.signal,
        onEvent: (e) => {
          finished = e.type === 'done' || e.type === 'error';
          if (e.type === 'delta') patchMessage(chatId, reply.id, (m) => ({ content: m.content + e.text }));
          else if (e.type === 'restart') patchMessage(chatId, reply.id, { content: '' });
          else if (e.type === 'done') patchMessage(chatId, reply.id, { products: e.products, followups: e.followups });
          else if (e.type === 'error') patchMessage(chatId, reply.id, { error: e.message });
        },
      });
      if (!finished) throw new Error('The connection was interrupted. Please try again.');
    } catch (err) {
      patchMessage(chatId, reply.id, err.name === 'AbortError' ? { stopped: true } : { error: err.message });
    } finally {
      patchMessage(chatId, reply.id, { pending: false });
      if (running.current === task) { // not when a newer question has taken over
        running.current = null;
        setStreaming(null);
      }
    }
  }, [patchMessage]);

  const stop = useCallback(() => running.current?.controller.abort(), []);

  /** Send `text`; `fresh` starts a new conversation, `editing` replaces that message and everything after it. */
  const send = useCallback((text, { fresh, editing } = {}) => {
    const content = text.trim().slice(0, MAX_INPUT);
    if (!content || (running.current && !fresh)) return;
    stop();
    const message = { id: uid(), role: 'user', content };
    let chatId = fresh ? null : activeId;
    if (!chatId) {
      chatId = uid();
      setChats((list) => [{ id: chatId, title: content.slice(0, 70), messages: [], updated: Date.now() }, ...list].slice(0, userId ? MAX_CHATS : 1));
      setOpenId(chatId);
    }
    const edited = editing ? messages.findIndex((m) => m.id === editing) : -1;
    run(chatId, [...(fresh ? [] : edited < 0 ? messages : messages.slice(0, edited)), message]);
  }, [activeId, messages, run, stop, userId]);

  const regenerate = useCallback(() => {
    const last = messages.findLastIndex((m) => m.role === 'assistant');
    if (last > 0 && !running.current) run(activeId, messages.slice(0, last));
  }, [activeId, messages, run]);

  /** Opens a chat, or the welcome screen for null. Guests have no list to find a chat in again, so theirs is cleared. */
  const open = useCallback((id) => {
    stop();
    setOpenId(id);
    if (id || userId || !active) return;
    setChats([]);
    const undo = () => { stop(); setChats([settled(active)]); setOpenId(active.id); };
    toast('Chat cleared', { action: { label: 'Undo', onClick: undo } });
  }, [active, stop, userId]);
  const remove = useCallback((id) => {
    const index = chats.findIndex((c) => c.id === id);
    if (id === activeId) open(null);
    setChats((list) => list.filter((c) => c.id !== id));
    const undo = () => setChats((list) => [...list.slice(0, index), settled(chats[index]), ...list.slice(index)]);
    toast('Chat deleted', { action: { label: 'Undo', onClick: undo } });
  }, [activeId, chats, open]);

  return {
    chats, activeId, messages, streaming, send, stop, regenerate, open, remove,
    feedback: (msgId, value) => patchMessage(activeId, msgId, (m) => ({ feedback: m.feedback === value ? null : value })),
  };
}

/* ───────────────────────── Pieces ───────────────────────── */

function Thinking() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((n) => Math.min(n + 1, STATUS.length - 1)), 1600);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="flex h-8 items-center" aria-live="polite">
      <AnimatePresence mode="wait">
        <motion.span key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="shimmer-text text-sm font-semibold">
          {STATUS[i]}…
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

function IconAction({ label, onClick, active, children }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} aria-pressed={active}
      className={cx('grid size-8 cursor-pointer place-items-center rounded-full transition pointer-coarse:size-9', active ? 'bg-peach text-ember' : 'text-muted hover:bg-sand hover:text-ink')}>
      {children}
    </button>
  );
}

function CopyAction({ text }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(markdownToText(text));
    } catch {
      return toast.error('Couldn’t copy. Select the text and copy it instead.');
    }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  };
  return <IconAction label={done ? 'Copied' : 'Copy'} onClick={copy}>{done ? <Check className="size-4 text-teal" /> : <Copy className="size-4" />}</IconAction>;
}

function UserMessage({ message, onEdit, editing, disabled }) {
  return (
    <div className={cx('group flex flex-col items-end transition', editing && 'opacity-50')}>
      <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-[22px] rounded-br-md bg-ink px-4 py-3 text-[15px] leading-relaxed text-white">{message.content}</p>
      <div className="mt-1 flex gap-0.5 transition pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100">
        <CopyAction text={message.content} />
        {!disabled && <IconAction label="Edit message" onClick={() => onEdit(message)}><Pencil className="size-3.5" /></IconAction>}
      </div>
    </div>
  );
}

function AssistantMessage({ message, last, streaming, onRegenerate, onFeedback, onFollowup }) {
  const live = streaming === message.id;
  return (
    <div className="flex gap-2.5 sm:gap-4">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-peach sm:size-9">
        <AIGlyph className="size-5 sm:size-6" thinking={live} />
      </span>
      <div className="min-w-0 flex-1 pt-1">
        {message.error ? (
          <div className="rounded-2xl border border-danger/25 bg-danger/[.05] p-4 text-sm text-danger">
            {message.error}
            {last && <Button size="sm" variant="danger" className="mt-3" onClick={onRegenerate}><RotateCcw className="size-3.5" /> Try again</Button>}
          </div>
        ) : live && !message.content ? (
          <Thinking />
        ) : (
          <Markdown text={message.content} streaming={live} />
        )}

        {message.stopped && <p className="mt-2 text-xs font-medium text-muted">Stopped generating.</p>}
        {message.products?.length > 0 && (
          <Rail className="mt-3" rowClassName="gap-3 pb-3 pt-1">
            {message.products.map((p) => <MiniProduct key={p.id} product={p} note={p.lowest && <>on {PLATFORMS[p.lowest.platform].name}</>} />)}
          </Rail>
        )}

        {!live && !message.error && message.content && (
          <div className="mt-2 flex items-center gap-0.5">
            <CopyAction text={message.content} />
            <IconAction label="Good answer" active={message.feedback === 'up'} onClick={() => onFeedback(message.id, 'up')}><ThumbsUp className="size-4" /></IconAction>
            <IconAction label="Bad answer" active={message.feedback === 'down'} onClick={() => onFeedback(message.id, 'down')}><ThumbsDown className="size-4" /></IconAction>
            {last && <IconAction label="Regenerate" onClick={onRegenerate}><RotateCcw className="size-4" /></IconAction>}
          </div>
        )}

        {last && !live && message.followups?.length > 0 && (
          <div className="mt-4 flex flex-col items-start gap-2">
            {message.followups.map((f) => (
              <button key={f} onClick={() => onFollowup(f)}
                className="flex cursor-pointer items-center gap-2 rounded-full border border-line-strong/70 bg-paper px-3.5 py-1.5 text-left text-sm text-ink/80 transition hover:border-ink hover:text-ink pointer-coarse:py-2">
                <CornerDownRight className="size-3.5 shrink-0 text-coral" />{f}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Welcome({ onPick }) {
  const { user } = useApp();
  return (
    <div className="relative flex flex-1 flex-col items-center justify-center text-center sm:py-8 short:py-0">
      <div className="relative grid size-16 place-items-center sm:size-28 sm:short:hidden">
        <Blob className="absolute inset-0 size-full animate-spin-slow text-peach" />
        <AIGlyph className="relative size-9 sm:size-14" />
      </div>
      <h2 className="mt-3 font-display text-[1.7rem] font-extrabold leading-tight tracking-tight sm:mt-6 sm:text-4xl sm:short:mt-0 sm:short:text-3xl">
        {user ? `Hi ${user.name.split(' ')[0]}, ` : 'Hi there, '}<br className="sm:hidden" />
        <Script className="text-[1.15em]">what are we buying?</Script>
      </h2>
      <p className="mt-2 max-w-md text-balance text-sm text-muted sm:mt-3 sm:short:mt-1 sm:short:max-w-none">Ask about phones, laptops, audio or watches in English, தமிழ் or Tanglish. I answer from thedly’s catalog with real store prices.</p>
      <div className="mt-4 grid w-full max-w-2xl grid-cols-2 gap-2 sm:mt-8 sm:gap-2.5 sm:short:mt-4">
        {STARTERS.map(([Icon, title, prompt]) => (
          <button key={title} onClick={() => onPick(prompt)}
            className="card group grid cursor-pointer grid-cols-[auto_1fr] content-start items-center gap-x-2 gap-y-1 rounded-2xl p-2.5 text-left transition hover:-translate-y-0.5 hover:shadow-lift sm:gap-x-3 sm:gap-y-0.5 sm:p-4 sm:short:p-3">
            <span className="grid size-7 place-items-center rounded-full bg-peach text-coral transition group-hover:bg-coral group-hover:text-white sm:row-span-2 sm:size-9 sm:self-start"><Icon className="size-3.5 sm:size-4" /></span>
            <span className="text-[13px] font-bold sm:text-sm">{title}</span>
            <span className="col-span-2 text-pretty text-xs leading-snug text-muted sm:col-span-1 sm:text-sm">{prompt}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ChatList({ chats, activeId, onOpen, onRemove }) {
  if (!chats.length) return <p className="px-3 py-6 text-center text-sm text-muted">Your conversations will appear here.</p>;
  return (
    <ul className="space-y-0.5">
      {chats.map((c) => (
        <li key={c.id} className="group relative">
          <button onClick={() => onOpen(c.id)}
            className={cx('w-full cursor-pointer rounded-2xl px-3 py-2.5 pr-12 text-left transition', c.id === activeId ? 'bg-peach' : 'hover:bg-sand')}>
            <span className="block truncate text-sm font-semibold">{c.title}</span>
            <span className="text-[11px] text-muted">{timeAgo(c.updated)}</span>
          </button>
          <button onClick={() => onRemove(c.id)} aria-label={`Delete “${c.title}”`}
            className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted transition hover:bg-danger/10 hover:text-danger pointer-coarse:size-9 pointer-fine:opacity-0 pointer-fine:focus-visible:opacity-100 pointer-fine:group-hover:opacity-100">
            <Trash2 className="size-3.5" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Shown to guests in place of the list. */
function GuestNote() {
  const link = { as: Link, state: { from: '/assistant' }, size: 'sm' };
  return (
    <div className="rounded-2xl bg-peach/60 p-4">
      <p className="text-sm font-bold">Want to keep your chats?</p>
      <p className="mt-1 text-xs leading-relaxed text-ink/70">You’re not signed in, so nothing is saved. This chat clears when you close or reload the page.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button {...link} to="/login">Sign in</Button>
        <Button {...link} to="/login?mode=signup" variant="outline">Join free</Button>
      </div>
    </div>
  );
}

/* ───────────────────────── Page ───────────────────────── */

/** Remounted when the account changes, so nobody sees another person's chats. */
export default function Assistant() {
  const { user } = useApp();
  return <ChatPage key={user?.id ?? 'guest'} userId={user?.id} />;
}

function ChatPage({ userId }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const chat = useChats(userId);
  const { messages, streaming, send } = chat;
  const [input, setInput] = useState('');
  const [editing, setEditing] = useState(null); // id of the sent message being rewritten
  const [historyOpen, setHistoryOpen] = useState(false);
  const [atBottom, setAtBottom] = useState(true);
  const screenRef = useRef(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const handedOver = useRef(null);
  const voice = useVoice({
    onText: (text) => setInput((typed) => [typed.trim(), text].filter(Boolean).join(' ').slice(0, MAX_INPUT)),
    onError: (message) => toast.error(message),
  });
  const talking = voice.status !== 'idle';

  // Full screen is part of the address (?full), so the phone's Back button leaves it and App hides the menus.
  const full = params.has('full');
  const handheld = useMediaQuery(`${PHONE}, (pointer: coarse)`);
  const openFull = useCallback(() => setParams({ full: '' }), [setParams]);
  const closeFull = useCallback(() => {
    if (window.history.state?.idx > 0) navigate(-1);
    else setParams({}, { replace: true });
  }, [navigate, setParams]);
  useFitScreen(screenRef, full);
  useEffect(() => {
    if (!full) inputRef.current?.blur(); // closes the phone keyboard, which would leave little room for the smaller chat
    else if (!handheld) inputRef.current?.focus();
  }, [full, handheld]);
  useEffect(() => {
    if (!full || historyOpen || talking) return undefined;
    const onKey = (e) => e.key === 'Escape' && closeFull();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [full, historyOpen, talking, closeFull]);

  const resize = () => {
    const el = inputRef.current;
    if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 180)}px`; }
  };
  useLayoutEffect(resize, [input, talking, full]);

  // After speaking, the message box is ready to edit or send. Not on touch screens, where that opens the keyboard.
  const talked = useRef(false);
  useEffect(() => {
    if (talked.current && !talking && window.matchMedia('(pointer: fine)').matches) inputRef.current?.focus();
    talked.current = talking;
  }, [talking]);

  // Another chat opens at its latest message; the welcome screen opens at the top.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    el.scrollTop = chat.activeId ? el.scrollHeight : 0;
    setAtBottom(true);
    setEditing(null);
  }, [chat.activeId]);

  // Follow the answer as it streams, unless the reader scrolled up.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && atBottom && messages.length) el.scrollTo({ top: el.scrollHeight, behavior: streaming ? 'auto' : 'smooth' });
  }, [messages, streaming, atBottom]);

  // Stay at the latest message when the chat changes size (full screen, keyboard).
  const following = atBottom && messages.length > 0;
  useEffect(() => {
    if (!following) return undefined;
    const el = scrollRef.current;
    let height = el.clientHeight;
    const resized = new ResizeObserver(() => {
      if (el.clientHeight !== height) el.scrollTop = el.scrollHeight;
      height = el.clientHeight;
    });
    resized.observe(el);
    return () => resized.disconnect();
  }, [following]);

  // Questions handed over from the hero or command palette (?q=…) start a fresh chat.
  useEffect(() => {
    const q = params.get('q');
    if (!q || handedOver.current === params) return;
    handedOver.current = params;
    setParams({}, { replace: true });
    send(q, { fresh: true });
  }, [params, setParams, send]);

  const submit = (e) => {
    e?.preventDefault();
    if (streaming || !input.trim()) return;
    send(input, { editing });
    stopEditing();
    setAtBottom(true);
  };
  const stopEditing = () => { setEditing(null); setInput(''); };
  const ask = (text) => { if (!streaming) { send(text); setAtBottom(true); } };
  const openChat = (id) => { voice.cancel(); chat.open(id); stopEditing(); setHistoryOpen(false); };
  const startNew = () => { openChat(null); inputRef.current?.focus(); };
  const onEdit = ({ id, content }) => { voice.cancel(); setEditing(id); setInput(content); inputRef.current?.focus(); };
  const onScroll = (e) => {
    const el = e.currentTarget;
    setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
  };
  const lastAssistant = messages.findLastIndex((m) => m.role === 'assistant');
  const history = userId
    ? <ChatList chats={chat.chats} activeId={chat.activeId} onOpen={openChat} onRemove={chat.remove} />
    : <GuestNote />;

  return (
    <Page className="max-w-[88rem] pb-4 max-sm:px-2 lg:pb-8">
      <div ref={screenRef} data-roomy={full || undefined} className={cx('grid grid-cols-1', full
        ? 'fixed inset-0 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))] sm:p-4'
        : 'h-[calc(100dvh-10.25rem-env(safe-area-inset-bottom))] min-h-[24rem] gap-4 sm:h-[calc(100dvh-13.5rem)] lg:h-[calc(100dvh-9rem)] lg:grid-cols-[290px_minmax(0,1fr)]')}>
        <aside className={cx('card hidden min-h-0 flex-col rounded-[28px] p-3', !full && 'lg:flex')}>
          <Button onClick={startNew} className="w-full"><MessageSquarePlus className="size-4" /> New chat</Button>
          {userId && <p className="mt-5 px-3 text-[11px] font-bold uppercase tracking-[.22em] text-muted">Recent</p>}
          <div className={cx('min-h-0 flex-1 overflow-y-auto', userId ? 'mt-1.5' : 'mt-3')}>{history}</div>
          <div className="relative mt-3 overflow-hidden rounded-2xl bg-ink p-4 text-white">
            <DotPatch className="absolute -right-2 -top-2 h-16 w-20 text-white/15" />
            <p className="relative flex items-center gap-2 text-sm font-bold"><TrendingDown className="size-4 text-mint" /> Grounded in real prices</p>
            <p className="relative mt-1 text-xs text-white/60">Answers use thedly’s catalog, checked {PRICES_CHECKED}. Confirm on the store before buying.</p>
          </div>
        </aside>

        <section className="card relative flex min-h-0 flex-col overflow-hidden rounded-[28px]">
          <header className="flex items-center justify-between gap-3 border-b border-line px-3 py-2.5 sm:px-5">
            <div className="flex items-center gap-2.5">
              <Button variant="ghost" size="icon" className={cx('size-9', !full && 'lg:hidden')} onClick={() => setHistoryOpen(true)} aria-label="Chat history"><History className="size-4" /></Button>
              <span className="grid size-9 place-items-center rounded-full bg-peach"><AIGlyph className="size-6" thinking={Boolean(streaming)} /></span>
              <div>
                <p className="text-sm font-bold">thedly AI</p>
                <p className="flex items-center gap-1.5 text-[11px] text-muted">
                  <span className={cx('size-1.5 rounded-full', streaming ? 'animate-pulse bg-coral' : 'bg-teal')} />
                  {streaming ? 'Thinking…' : <>Online<span className="hidden sm:inline"> · catalog-grounded</span></>}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {messages.length > 0 && <Button variant="outline" size="sm" onClick={startNew}><MessageSquarePlus className="size-3.5" /> New chat</Button>}
              <IconAction label={full ? 'Exit full screen' : 'Full screen'} onClick={full ? closeFull : openFull}>
                {full ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </IconAction>
            </div>
          </header>

          <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-8 sm:py-6 sm:short:py-4">
            <div role="log" aria-label="Conversation" aria-busy={Boolean(streaming)} className="mx-auto flex min-h-full max-w-3xl flex-col gap-7">
              {messages.length === 0 ? <Welcome onPick={ask} /> : messages.map((m, i) => (
                <motion.div key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
                  {m.role === 'user'
                    ? <UserMessage message={m} onEdit={onEdit} editing={editing === m.id} disabled={Boolean(streaming)} />
                    : <AssistantMessage message={m} last={i === lastAssistant && i === messages.length - 1} streaming={streaming}
                        onRegenerate={chat.regenerate} onFeedback={(id, v) => { chat.feedback(id, v); toast.success('Thanks for the feedback'); }} onFollowup={ask} />}
                </motion.div>
              ))}
            </div>
          </div>

          <form onSubmit={submit} className="relative px-3 pb-3 sm:px-6 sm:pb-5">
            <AnimatePresence>
              {!atBottom && messages.length > 0 && (
                <motion.button initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
                  onClick={() => setAtBottom(true)} aria-label="Jump to latest"
                  className="absolute -top-12 left-1/2 grid size-9 -translate-x-1/2 cursor-pointer place-items-center rounded-full border border-line-strong bg-paper shadow-lift">
                  <ArrowDown className="size-4" />
                </motion.button>
              )}
            </AnimatePresence>
            <div className="mx-auto max-w-3xl">
              {editing && (
                <p className="mb-2 flex items-center justify-between gap-3 rounded-2xl bg-peach/60 py-1 pl-4 pr-1 text-xs font-semibold">
                  <span className="flex items-center gap-2"><Pencil className="size-3.5 text-coral" /> Editing: sending replaces the answers below this message</span>
                  <IconAction label="Cancel editing" onClick={stopEditing}><X className="size-4" /></IconAction>
                </p>
              )}
              <div className="flex items-end gap-2 rounded-[26px] border border-line-strong/70 bg-sand p-2 pl-4 transition focus-within:border-coral/50 focus-within:bg-paper focus-within:ring-4 focus-within:ring-coral/10">
                {talking && <VoiceBar voice={voice} />}
                <textarea
                  hidden={talking}
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value.slice(0, MAX_INPUT))}
                  onFocus={() => { if (handheld && !full) openFull(); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e); }}
                  rows={1}
                  enterKeyHint="send"
                  aria-label="Message thedly AI"
                  placeholder="Ask about any product…"
                  className="no-scrollbar max-h-44 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-[15px] placeholder:text-muted"
                />
                {!talking && voiceSupported && (
                  <Button variant="ghost" size="icon" className="text-muted hover:text-ink" onClick={voice.start} aria-label="Ask by voice" title="Ask by voice"><Mic className="size-[18px]" /></Button>
                )}
                {talking ? null : streaming
                  ? <Button size="icon" variant="accent" onClick={chat.stop} aria-label="Stop generating"><Square className="size-3.5 fill-current" /></Button>
                  : <Button type="submit" size="icon" disabled={!input.trim()} aria-label="Send"><ArrowUp className="size-4" /></Button>}
              </div>
              <p className="flex justify-between gap-3 px-2 text-[11px] text-muted *:mt-2">
                <span className="pointer-coarse:hidden">{talking ? 'Enter to finish · Esc to cancel' : 'Enter to send · Shift + Enter for a new line'}</span>
                {input.length > MAX_INPUT * 0.8 && <span className={cx(input.length >= MAX_INPUT && 'font-semibold text-danger')}>{input.length}/{MAX_INPUT}</span>}
              </p>
            </div>
          </form>
        </section>
      </div>

      <Sheet open={historyOpen} onClose={() => setHistoryOpen(false)} title="Your chats">
        <Button onClick={startNew} className="mb-4 w-full"><MessageSquarePlus className="size-4" /> New chat</Button>
        {history}
      </Sheet>
    </Page>
  );
}
