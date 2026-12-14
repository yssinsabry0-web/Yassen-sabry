import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

dotenv.config();

const API_ROUTE_MAP: { prefix: string; modulePath: string }[] = [
  { prefix: '/api/neighborhoods', modulePath: '/api/neighborhoods.ts' },
  { prefix: '/api/feed', modulePath: '/api/feed.ts' },
  { prefix: '/api/auth', modulePath: '/api/auth.ts' },
  { prefix: '/api/questions', modulePath: '/api/questions.ts' },
  { prefix: '/api/answers', modulePath: '/api/answers.ts' },
  { prefix: '/api/sponsor-inquiries', modulePath: '/api/sponsor-inquiries.ts' },
  { prefix: '/api/admin', modulePath: '/api/admin.ts' },
];

function vercelApiDevPlugin(): Plugin {
  return {
    name: 'vercel-api-dev-router',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url || '/';
        const pathname = new URL(rawUrl, 'http://localhost').pathname;
        if (!pathname.startsWith('/api/')) {
          next();
          return;
        }

        const matched = API_ROUTE_MAP.find(
          (route) => pathname === route.prefix || pathname.startsWith(`${route.prefix}/`),
        );
        if (!matched) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'API route not found.' }));
          return;
        }

        try {
          const mod = await server.ssrLoadModule(matched.modulePath);
          if (typeof mod.default !== 'function') {
            throw new Error(`Missing default handler export in ${matched.modulePath}`);
          }
          await mod.default(req, res);
        } catch (error) {
          console.error(`Dev API handler error (${pathname}):`, error);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: 'Internal server error.' }));
          }
        }
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      vercelApiDevPlugin(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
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
