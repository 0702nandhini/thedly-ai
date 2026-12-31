import { AnimatePresence } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import CommandPalette from './components/CommandPalette';
import ErrorBoundary from './components/ErrorBoundary';
import { Background, CompareTray, Footer, MobileDock, Navbar } from './components/Layout';
import { Button, Page, Script, Spinner } from './components/ui';
import { useApp } from './context/AppContext';
import { useScrollMemory } from './lib/hooks';

const Home = lazy(() => import('./pages/Home'));
const Search = lazy(() => import('./pages/Search'));
const Product = lazy(() => import('./pages/Product'));
const Compare = lazy(() => import('./pages/Compare'));
const Assistant = lazy(() => import('./pages/Assistant'));
const Finder = lazy(() => import('./pages/Finder'));
const Account = lazy(() => import('./pages/Account'));
const Login = lazy(() => import('./pages/Login'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));

/** Full-screen views render without the navbar, dock and footer. */
const isImmersive = ({ pathname, search }) => ['/login', '/reset-password'].includes(pathname)
  || (pathname === '/assistant' && new URLSearchParams(search).has('full'));

function RequireAuth({ children }) {
  const { user } = useApp();
  const location = useLocation();
  return user ? children : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
}

function NotFound() {
  return (
    <Page className="grid min-h-[60vh] place-items-center text-center">
      <div>
        <p className="font-display text-[clamp(6rem,22vw,12rem)] font-extrabold leading-none tracking-tighter text-coral">4<Script color="text-ink">o</Script>4</p>
        <h1 className="mt-2 font-display text-2xl font-bold">This page wandered off</h1>
        <p className="mt-2 text-muted">The page you are looking for doesn&apos;t exist or has moved.</p>
        <Button as={Link} to="/" className="mt-8"><ArrowLeft className="size-4" /> Back to home</Button>
      </div>
    </Page>
  );
}

export default function App() {
  const location = useLocation();
  const immersive = isImmersive(location);
  useScrollMemory();

  return (
    <>
      <Background />
      {!immersive && <Navbar />}
      <main className={immersive ? 'relative z-10 min-h-dvh' : 'relative z-10 min-h-dvh pt-20 sm:pt-28'}>
        <ErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<div className="grid h-[60vh] place-items-center"><Spinner className="size-8" /></div>}>
            <AnimatePresence mode="wait">
              <Routes location={location} key={location.pathname}>
                <Route path="/" element={<Home />} />
                <Route path="/search" element={<Search />} />
                <Route path="/product/:id" element={<Product />} />
                <Route path="/compare" element={<Compare />} />
                <Route path="/assistant" element={<Assistant />} />
                <Route path="/finder" element={<Finder />} />
                <Route path="/login" element={<Login />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </AnimatePresence>
          </Suspense>
        </ErrorBoundary>
      </main>
      {!immersive && <>
        <Footer />
        <MobileDock />
        <CompareTray />
      </>}
      <CommandPalette />
    </>
  );
}
