// Starts `vite preview` for an e2e script and stops it again.
// Vite runs as a direct child of node (not through npx), so stop() signals Vite itself and
// waits for it to exit. A preview left running would block the next one: Vite 8.4+ refuses to
// start a second preview process for the same project.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const viteDir = dirname(createRequire(import.meta.url).resolve('vite/package.json'));
const vite = join(viteDir, 'bin/vite.js');

export async function startPreview(port) {
  const origin = `http://localhost:${port}`;
  const child = spawn(process.execPath, [vite, 'preview', '--port', String(port), '--strictPort'], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  const exited = new Promise((resolve) => child.once('exit', resolve));
  let exitCode = null;
  exited.then((code) => {
    exitCode = code ?? 'signal';
  });

  for (let waited = 0; ; waited += 250) {
    if (exitCode !== null) throw new Error(`vite preview exited with ${exitCode}`);
    if (waited > 30_000) {
      child.kill();
      throw new Error('vite preview did not start');
    }
    const up = await fetch(origin).then(
      (r) => r.ok,
      () => false,
    );
    if (up) break;
    await new Promise((r) => setTimeout(r, 250));
  }

  return {
    origin,
    async stop() {
      if (exitCode !== null) return;
      child.kill();
      await exited;
    },
  };
}
