// Runs the built app against the stand-in for GitHub: npm run demo
import { build, preview } from 'vite';
import { fakeGitHub } from './fake-github.ts';

process.env.VITE_GITHUB_API = 'http://localhost:4174';
fakeGitHub(4000).listen(4174, 'localhost');
await build({ build: { outDir: 'dist/demo' } });
const server = await preview({ build: { outDir: 'dist/demo' }, preview: { port: 4173, strictPort: true } });
server.printUrls();
console.log('  Sign in with any made-up token. Never a real one.');
