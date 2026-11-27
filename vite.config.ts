import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (
                id.includes('/react/') ||
                id.includes('/react-dom/') ||
                id.includes('/scheduler/') ||
                id.includes('/react-is/')
              ) {
                return 'react-vendor';
              }
              if (id.includes('/react-router')) {
                return 'router';
              }
              if (id.includes('/@tanstack/') || id.includes('/@supabase/')) {
                return 'query-supabase';
              }
              if (id.includes('/recharts/')) {
                return 'charts';
              }
              if (
                id.includes('/victory-vendor/') ||
                id.includes('/d3-') ||
                id.includes('/es-toolkit/') ||
                id.includes('/decimal.js-light/')
              ) {
                return 'charts-deps';
              }
              if (id.includes('/jspdf/')) {
                return 'pdf-export';
              }
              if (id.includes('/jszip/') || id.includes('/file-saver/')) {
                return 'zip-export';
              }
              if (
                id.includes('/@hello-pangea/') ||
                id.includes('/lucide-react/') ||
                id.includes('/motion') ||
                id.includes('/framer-motion/')
              ) {
                return 'dnd-icons';
              }
              return undefined;
            }

            if (
              id.includes('/src/lib/') ||
              id.includes('/src/hooks/') ||
              id.includes('/src/constants/')
            ) {
              return 'crm-data';
            }

            return undefined;
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
