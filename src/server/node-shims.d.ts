/**
 * Minimal ambient declarations for the Node built-ins used by the SSR server.
 * Keeps `tsc --noEmit` working without requiring @types/node.
 */

declare const process: {
  cwd(): string;
  env: Record<string, string | undefined>;
  exit(code?: number): never;
};

declare module 'node:fs' {
  export function mkdirSync(
    path: string,
    options?: { recursive?: boolean },
  ): string | undefined;
  export function existsSync(path: string): boolean;
  export function readFileSync(path: string, encoding: 'utf8'): string;
  export function readFileSync(path: string): string;
  export function writeFileSync(
    path: string,
    data: string,
    encoding?: string,
  ): void;
  export function renameSync(from: string, to: string): void;
  export function copyFileSync(src: string, dest: string): void;
  export function statSync(path: string): { isFile(): boolean };
}

declare module 'node:path' {
  export function join(...parts: string[]): string;
  export function resolve(...parts: string[]): string;
  export function extname(path: string): string;
}

declare module 'node:http' {
  interface Server {
    listen(port: number, hostname?: string, callback?: () => void): Server;
    listen(port: number, callback?: () => void): Server;
  }
  export function createServer(
    listener: (req: any, res: any) => void | Promise<void>,
  ): Server;
}
