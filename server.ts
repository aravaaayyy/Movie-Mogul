import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import apiApp from './api/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    apiApp.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    apiApp.use(express.static(distDir));
    apiApp.get(/^(?!\/api(?:\/|$)).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  apiApp.listen(PORT, '0.0.0.0', () => {
    console.log(`Movie Mogul server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start Movie Mogul server:', err);
  process.exit(1);
});
