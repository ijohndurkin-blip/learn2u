import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import vercel from './vercel.json' with { type: 'json' };

// `vite preview` sends the same security headers as Vercel, so local checks match production.
const headers = Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value]));

export default defineConfig({
  plugins: [react()],
  build: { target: 'es2020' },
  preview: { headers },
});
