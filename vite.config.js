import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ plugins: [react()], base: '/sticker-audio-studio/', build: { target: 'es2020' } });
