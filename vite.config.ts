import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  // Use import.meta.dirname (ESM-safe) instead of __dirname
  const root = import.meta.dirname ?? path.dirname(new URL(import.meta.url).pathname);
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(root, '.'),
      },
    },
    // Lazy screens import these; listing them stops the dev server from re-optimizing mid-session
    // (which showed as "504 Outdated Optimize Dep" and a crashed screen).
    optimizeDeps: {
      include: [
        'jspdf',
        'three',
        'three/addons/controls/OrbitControls.js',
        'three/addons/environments/RoomEnvironment.js',
        'dompurify',
      ],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
