import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Tests only. The app's build settings stay in vite.config.js, untouched.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{js,jsx}'],
    restoreMocks: true,
  },
});
