// Build script: bundles src/ with esbuild into dist/ (static site + PWA) and dist/single.html (one-file build).
// Usage: npm run build   |   npm run dev (watch + local server on http://localhost:5173)
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';

const watch = process.argv.includes('--watch');
const out = 'dist';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const opts = {
  entryPoints: { app: 'src/main.jsx' },
  bundle: true,
  minify: !watch,
  sourcemap: watch,
  format: 'iife',
  target: ['es2020', 'chrome90', 'safari15'],
  outdir: out,
  loader: { '.js': 'jsx' },
  define: { 'process.env.NODE_ENV': watch ? '"development"' : '"production"' },
  jsx: 'automatic',
  logLevel: 'info',
};

function copyStatic() {
  fs.cpSync('public', out, { recursive: true });
  const css = fs.readFileSync('src/styles.css', 'utf8');
  fs.writeFileSync(path.join(out, 'app.css'), css);
  const html = fs.readFileSync('index.html', 'utf8');
  fs.writeFileSync(path.join(out, 'index.html'), html);
  if (fs.existsSync(path.join(out, 'app.js'))) {
    const js = fs.readFileSync(path.join(out, 'app.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
    const single = html
      .replace(/<link rel="stylesheet" href="\/?app\.css">/, `<style>${css}</style>`)
      .replace(/<script src="\/?app\.js" defer><\/script>/, () => `<script>${js}</script>`)
      .replace(/<link rel="manifest"[^>]*>/, '');
    fs.writeFileSync(path.join(out, 'single.html'), single);
  }
}

function isPortOpen(port) {
  return new Promise((resolve) => {
    const sock = net.createConnection({ port, host: '127.0.0.1' });
    sock.setTimeout(500);
    sock.on('connect', () => { sock.destroy(); resolve(true); });
    sock.on('error', () => { sock.destroy(); resolve(false); });
    sock.on('timeout', () => { sock.destroy(); resolve(false); });
  });
}

if (watch) {
  let backendProc = null;
  const backendUp = await isPortOpen(8787);
  if (!backendUp && fs.existsSync('backend/server.js')) {
    backendProc = spawn(process.execPath, ['backend/server.js'], { stdio: 'inherit' });
    process.on('exit', () => { if (backendProc) try { backendProc.kill(); } catch (e) {} });
  }

  const ctx = await esbuild.context(opts);
  await ctx.watch();
  copyStatic();
  fs.watch('src', { recursive: true }, () => copyStatic());

  const server = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    // Proxy /api/* and /health to verification backend on 8787
    if (cleanUrl.startsWith('/api/') || cleanUrl === '/health') {
      const proxyReq = http.request({
        hostname: '127.0.0.1',
        port: 8787,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, host: '127.0.0.1:8787' },
      }, (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
        proxyRes.pipe(res);
      });
      proxyReq.on('error', () => {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Verification backend unavailable.' }));
      });
      req.pipe(proxyReq);
      return;
    }

    let p;
    try {
      const decoded = decodeURIComponent(cleanUrl);
      if (decoded.includes('\0')) {
        res.writeHead(400, { 'Content-Type': 'text/plain', 'X-Content-Type-Options': 'nosniff' });
        return res.end('Bad Request');
      }
      const distRoot = path.resolve(out);
      const cand = path.resolve(distRoot, '.' + (decoded.startsWith('/') ? decoded : '/' + decoded));
      if ((cand === distRoot || cand.startsWith(distRoot + path.sep)) && fs.existsSync(cand) && fs.statSync(cand).isFile()) {
        p = cand;
      } else {
        p = path.join(distRoot, 'index.html');
      }
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'text/plain', 'X-Content-Type-Options': 'nosniff' });
      return res.end('Bad Request');
    }
    const ext = path.extname(p);
    const types = {
      '.js': 'text/javascript',
      '.css': 'text/css',
      '.html': 'text/html',
      '.png': 'image/png',
      '.svg': 'image/svg+xml',
      '.ico': 'image/x-icon',
      '.webmanifest': 'application/manifest+json',
      '.json': 'application/json',
      '.xml': 'application/xml',
      '.txt': 'text/plain; charset=utf-8',
      '.woff2': 'font/woff2',
      '.woff': 'font/woff',
    };
    res.setHeader('Content-Type', types[ext] || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (ext === '.html') {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self' https://www.gstatic.com https://apis.google.com https://www.googletagmanager.com https://www.phone.email; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:; connect-src 'self' http://127.0.0.1:8787 http://localhost:8787 https://*.workers.dev https://*.googleapis.com https://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.google-analytics.com https://region1.google-analytics.com https://query1.finance.yahoo.com https://query2.finance.yahoo.com https://api.mfapi.in https://user.phone.email https://www.phone.email wss:; frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://www.phone.email; object-src 'none'; base-uri 'self'; frame-ancestors 'self'"
      );
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    fs.createReadStream(p).pipe(res);
  });
  server.listen(5173, () => console.log('FINORA dev server: http://localhost:5173'));
} else {
  await esbuild.build(opts);
  copyStatic();
  console.log('Built to dist/. Host the dist folder anywhere static.');
}
