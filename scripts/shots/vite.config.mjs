// The app with sample data, for taking the screenshots on the home page:
//   npx vite --config scripts/shots/vite.config.mjs      then  node scripts/shots/take.mjs
// src/api is swapped for ./mock-api.js (nothing leaves the computer) and the clock is fixed to a Wednesday morning.
// ?accent=pink&theme=dark on the address picks the app colour and theme for that picture.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const realApi = path.join(root, 'src/api/index.js').replace(/\\/g, '/');
const mock = path.join(here, 'mock-api.js').replace(/\\/g, '/');
export const CLOCK = '2026-11-11T09:42:00';

export default defineConfig({
  root,
  envDir: root,
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  server: { port: 4210, strictPort: true },
  plugins: [
    react(),
    {
      name: 'sample-data',
      enforce: 'pre',
      async resolveId(source, importer, opts) {
        if (!importer || !/(^|\/)api(\/index(\.js)?)?$/.test(source)) return null;
        const r = await this.resolve(source, importer, { ...opts, skipSelf: true });
        return r && r.id.replace(/\\/g, '/') === realApi ? mock : null;
      },
      transformIndexHtml(html) {
        const clock = `<script>(function(){var R=Date,off=new R(${JSON.stringify(CLOCK)}).getTime()-R.now();
function D(){var a=[].slice.call(arguments);return a.length?new (Function.prototype.bind.apply(R,[null].concat(a))):new R(R.now()+off)}
D.prototype=R.prototype;D.now=function(){return R.now()+off};D.parse=R.parse;D.UTC=R.UTC;window.Date=D;
try{var q=new URLSearchParams(location.search);localStorage.setItem('auragoal.theme',q.get('theme')||'light');localStorage.setItem('auragoal.accent',q.get('accent')||'blue');localStorage.setItem('auragoal.reviewed','[]');localStorage.setItem('auragoal.installDismissed','1');if(!q.has('keep'))localStorage.removeItem('auragoal.focus')}catch(e){}})()</script>`;
        return html.replace('<head>', `<head>${clock}`);
      },
    },
  ],
});
