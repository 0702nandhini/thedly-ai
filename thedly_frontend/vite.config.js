import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Without it the live site would look for the API on each visitor's own computer.
if (process.env.VERCEL && !process.env.VITE_API_URL) {
  throw new Error('Set VITE_API_URL (your FastAPI Cloud address) in Vercel → Settings → Environment Variables.');
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
