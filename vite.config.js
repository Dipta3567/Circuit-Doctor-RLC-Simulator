import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' lets the built site work from any folder, including GitHub Pages.
export default defineConfig({
  plugins: [react()],
  base: './',
  // Plotly is loaded on its own when the first chart appears; it is about 1.1 MB.
  build: { chunkSizeWarningLimit: 1300 },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{js,jsx}'],
  },
});
