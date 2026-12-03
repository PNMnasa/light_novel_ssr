// Dev entry: SSR request handler + Vite middleware for the hydrated client.
import http from 'node:http';
import { createServer as createViteServer } from 'vite';

const port = Number(process.env.PORT ?? 3000);

const vite = await createViteServer({
  server: { middlewareMode: true },
  appType: 'custom',
});

const { handleRequest } = await vite.ssrLoadModule('/src/server/index.ts');

http
  .createServer((req, res) => {
    handleRequest(req, res, { dev: true })
      .then((handled) => {
        if (!handled) {
          vite.middlewares(req, res, () => {
            res.statusCode = 404;
            res.end('Not found');
          });
        }
      })
      .catch((error) => {
        vite.ssrFixStacktrace(error);
        res.statusCode = 500;
        res.end(error instanceof Error ? error.message : 'Internal Server Error');
      });
  })
  .listen(port, () => {
    console.log(`SSR dev server running at http://localhost:${port}`);
  });
