import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Check, CircleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cloudinary } from '../lib/format';
import { useApi } from '../lib/hooks';
import { Blob, Cross, DotPatch, Ring, Triangles } from './Decor';
import Logo from './Logo';
import { Script, Sticker, cx } from './ui';

const PERKS = ['Price-drop alerts on anything you watch', 'AI picks tuned to your wishlist', 'Wishlist and alerts on all your devices'];

function Showcase() {
  const { data } = useApi('/products/meta');
  const images = (data?.categories ?? []).map((c) => c.images?.[0]).filter(Boolean);
  const spots = ['left-[8%] top-[6%] size-40 -rotate-6', 'right-[6%] top-[22%] size-36 rotate-6', 'left-[22%] bottom-[2%] size-32 rotate-3', 'right-[16%] bottom-[10%] size-28 -rotate-6'];

  return (
    <aside className="relative m-3 hidden overflow-hidden rounded-[2.5rem] bg-peach p-10 lg:flex lg:flex-col lg:justify-between xl:p-12">
      <Blob className="absolute -right-24 -top-24 w-[26rem] text-blush/70" />
      <Blob variant={1} className="absolute -bottom-28 -left-24 w-[24rem] text-mint/50" />
      <DotPatch className="absolute left-[40%] top-10 h-24 w-36 text-mint" />
      <Triangles className="absolute right-10 top-[45%] text-ink/70" />
      <Cross className="absolute left-12 top-[48%] size-4 text-ink/50" />
      <Ring className="absolute bottom-[30%] right-[42%] text-ink/40" />

      <Logo className="relative" />

      <div className="relative h-[44%] min-h-64">
        {images.slice(0, 4).map((img, i) => (
          <motion.div key={img} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1, y: [0, -8, 0] }}
            transition={{ opacity: { delay: 0.15 * i }, scale: { delay: 0.15 * i }, y: { repeat: Infinity, duration: 6, delay: i * 1.3 } }}
            className={cx('absolute grid place-items-center rounded-[2rem] bg-paper p-4 shadow-lift', spots[i])}>
            <img src={cloudinary(img, 260)} alt="" className="photo size-full object-contain" />
          </motion.div>
        ))}
        <Sticker tone="bg-coral text-white" className="absolute left-[46%] top-[36%] size-24 rotate-[-10deg]">
          <span className="block text-[10px] font-bold tracking-wider">BEST</span>
          <span className="block text-xl">PRICE</span>
          <span className="block text-[10px] font-bold tracking-wider">FOUND</span>
        </Sticker>
      </div>

      <div className="relative">
        <h2 className="max-w-md font-display text-5xl font-extrabold leading-[.95] tracking-[-0.04em]">
          Shop smart,<br /><Script className="text-[1.15em]">just for you.</Script>
        </h2>
        <ul className="mt-6 space-y-2.5">
          {PERKS.map((p) => (
            <li key={p} className="flex items-center gap-3 text-sm font-medium text-ink/75">
              <span className="grid size-5 place-items-center rounded-full bg-ink"><Check className="size-3 text-white" strokeWidth={3} /></span>{p}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

export function AuthHeading({ title, children }) {
  return (
    <>
      <h1 className="font-display text-[2.6rem] font-extrabold leading-none tracking-[-0.04em]">{title}<span className="text-coral">.</span></h1>
      <p className="mt-3 text-sm text-muted">{children}</p>
    </>
  );
}

export function AuthError({ children }) {
  return (
    <AnimatePresence>
      {children && (
        <motion.p role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
          className="mb-4 flex gap-2.5 overflow-hidden rounded-2xl border border-danger/25 bg-danger/[.06] p-3.5 text-sm text-danger">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />{children}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

/** Full-screen shell of the sign-in and reset-password pages. */
export default function AuthLayout({ footer, children }) {
  return (
    <div className="grid min-h-dvh grid-cols-1 lg:grid-cols-[1.05fr_1fr]">
      <Showcase />

      <section className="relative flex flex-col px-5 py-6 sm:px-10">
        <div className="relative flex items-center justify-between">
          <Logo className="lg:invisible" />
          <Link to="/" className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-muted transition hover:bg-ink/[.05] hover:text-ink"><ArrowLeft className="size-4" /> Home</Link>
        </div>

        <div className="relative mx-auto flex w-full max-w-[26rem] flex-1 flex-col justify-center py-8 sm:py-10">
          {children}
        </div>

        {footer && <p className="relative mx-auto max-w-xs text-center text-xs leading-relaxed text-muted sm:max-w-none">{footer}</p>}
      </section>
    </div>
  );
}
