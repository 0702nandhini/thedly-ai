import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import App from './App';
import { AppProvider } from './context/AppContext';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AppProvider>
        <App />
        <Toaster
          theme="light"
          position="top-center"
          toastOptions={{ style: { background: '#fff', border: '1px solid #f1e0d5', color: '#1e2334', borderRadius: '18px', fontFamily: '"Plus Jakarta Sans", sans-serif', boxShadow: '0 18px 40px -24px rgba(120,60,30,.45)' } }}
        />
      </AppProvider>
    </BrowserRouter>
  </StrictMode>,
);
