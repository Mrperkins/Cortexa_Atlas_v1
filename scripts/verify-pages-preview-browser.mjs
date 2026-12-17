import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn, spawnSync } from 'node:child_process';

const base = '/Cortexa_Atlas_v1/';
const root = resolve('dist/public');
const html = await readFile(join(root, 'index.html'), 'utf8');
assert.match(html, /\/Cortexa_Atlas_v1\/assets\//);
assert.doesNotMatch(html, /rel="manifest"/);
const executable = [process.env.ATLAS_BROWSER_EXECUTABLE, 'google-chrome', 'chromium'].filter(Boolean)
  .find(candidate => spawnSync(candidate, ['--version']).status === 0);
assert.ok(executable, 'A real Chrome/Chromium browser is required');

// Run against the production bundle mounted at the actual repository subpath.
const scenario = async function () {
  const check = (condition, message) => { if (!condition) throw Error(message); };
  const wait = async test => {
    for (let n = 0; n < 200; n++) {
      if (test()) return;
      await new Promise(r => setTimeout(r, 25));
    }
    throw Error('Preview UI timeout: ' + document.body.textContent.slice(0, 1500));
  };
  if (!sessionStorage.getItem('pagesReloadVerified')) {
    await wait(() => document.querySelector('[data-testid="home-page"]'));
  }
  await wait(() => document.body.textContent.includes('INTERFACE PREVIEW'));
  check(document.body.textContent.includes('Server features unavailable'), 'Missing backend limitation');
  if (!sessionStorage.getItem('pagesReloadVerified')) document.querySelector('[data-testid="card-tool-feed"]').click();
  await wait(() => location.hash === '#/feed' && document.querySelector('[data-testid="top-nav"]'));
  if (!sessionStorage.getItem('pagesReloadVerified')) {
    sessionStorage.setItem('pagesReloadVerified', 'true');
    location.reload();
    return await new Promise(() => {});
  }
  document.querySelector('[data-testid="nav-home"]').click();
  await wait(() => document.querySelector('[data-testid="home-page"]'));
  const response = await fetch('/api/cases', { method: 'POST', body: 'preview-test-only' });
  check(response.status === 503, 'Preview mutation pretended to succeed');
  check((await response.json()).error === 'pages_preview_backend_unavailable', 'Missing explicit API boundary');
  check((await navigator.serviceWorker.getRegistrations()).length === 0, 'Preview installed a service worker');
  check(location.pathname === '/Cortexa_Atlas_v1/', 'Navigation escaped repository base');
  return { home: true, feedNavigation: true, hashRouteReload: true, mutationBlocked: true, noServiceWorker: true };
};
let resolveResult, rejectResult;
let apiNetworkRequests = 0;
const result = new Promise((resolve, reject) => { resolveResult = resolve; rejectResult = reject; });
const server = createServer(async (req, res) => {
  try {
    if (req.url === '/__preview_result') {
      let body = ''; for await (const chunk of req) body += chunk;
      resolveResult(JSON.parse(body)); res.end('{}'); return;
    }
    if (req.url.startsWith('/api/')) apiNetworkRequests++;
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (!pathname.startsWith(base)) { res.statusCode = 404; res.end(); return; }
    const file = resolve(root, pathname.slice(base.length) || 'index.html');
    if (!file.startsWith(root + '/')) { res.statusCode = 404; res.end(); return; }
    if (file.endsWith('/index.html')) {
      res.setHeader('Content-Type', 'text/html');
      const script = `(${scenario.toString()})().then(result=>fetch('/__preview_result',{method:'POST',body:JSON.stringify({ok:true,result})})).catch(error=>fetch('/__preview_result',{method:'POST',body:JSON.stringify({ok:false,error:error.stack})}));`;
      res.end(html.replace('</body>', `<script>${script}</script></body>`)); return;
    }
    const types = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
    res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const profile = await mkdtemp(join(tmpdir(), 'atlas-pages-'));
const browser = spawn(executable, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--disable-background-networking', '--user-data-dir=' + profile, `http://127.0.0.1:${server.address().port}${base}`], { stdio: 'ignore' });
browser.on('error', rejectResult);
browser.on('exit', code => { if (code !== null && code !== 0) rejectResult(Error('Chrome exited before verification: ' + code)); });
const timer = setTimeout(() => rejectResult(Error('Pages browser test timed out')), 45000);
try {
  const observed = await result;
  assert.equal(observed.ok, true, observed.error);
  assert.equal(apiNetworkRequests, 0, 'Preview leaked an API request to the static host');
  console.log(JSON.stringify({ ...observed, apiNetworkRequests }));
} finally {
  clearTimeout(timer); browser.kill('SIGTERM');
  server.closeAllConnections(); await new Promise(r => server.close(r));
  await new Promise(r => setTimeout(r, 200));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
