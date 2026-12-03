import http from 'node:http';
import { handleRequest } from './index.ts';

const port = Number(process.env['PORT'] ?? 3000);

http
  .createServer((req, res) => {
    handleRequest(req, res, { dev: false }).catch((error: unknown) => {
      res.statusCode = 500;
      res.end(
        error instanceof Error ? error.message : 'Internal Server Error',
      );
    });
  })
  .listen(port, () => {
    console.log(`SSR server running at http://localhost:${port}`);
  });
