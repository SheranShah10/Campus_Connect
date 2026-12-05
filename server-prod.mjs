import http from 'http';
import net from 'net';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_PORT = Number(process.env.PORT || 3000);
const API_PORT = 5001;
const WEB_PORT = 3001;

const apiEnv = {
  ...process.env,
  PORT: String(API_PORT),
  NODE_ENV: process.env.NODE_ENV || 'production',
  FRONTEND_URL:
    process.env.FRONTEND_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    `http://127.0.0.1:${PUBLIC_PORT}`,
  COOKIE_SECURE: process.env.COOKIE_SECURE ?? 'false',
};

const webEnv = {
  ...process.env,
  PORT: String(WEB_PORT),
  NODE_ENV: 'production',
  BACKEND_ORIGIN: `http://127.0.0.1:${API_PORT}`,
  NEXT_PUBLIC_API_URL: '/api',
  NEXT_PUBLIC_SOCKET_URL: '',
};

const apiProc = spawn('node', ['dist/index.js'], {
  cwd: path.join(__dirname, 'backend'),
  env: apiEnv,
  stdio: 'inherit',
});

const nextBin = path.join(__dirname, 'frontend', 'node_modules', 'next', 'dist', 'bin', 'next');
const webProc = spawn('node', [nextBin, 'start', '-p', String(WEB_PORT)], {
  cwd: path.join(__dirname, 'frontend'),
  env: webEnv,
  stdio: 'inherit',
});

for (const [name, proc] of [
  ['API', apiProc],
  ['WEB', webProc],
]) {
  proc.on('exit', (code) => {
    console.error(`[${name}] exited with code ${code}`);
    process.exit(code || 1);
  });
}

function isApiPath(url = '/') {
  return (
    url.startsWith('/api') ||
    url.startsWith('/uploads') ||
    url.startsWith('/socket.io')
  );
}

const server = http.createServer((req, res) => {
  const targetPort = isApiPath(req.url) ? API_PORT : WEB_PORT;
  const proxyReq = http.request(
    {
      hostname: '127.0.0.1',
      port: targetPort,
      path: req.url,
      method: req.method,
      headers: {
        ...req.headers,
        host: req.headers.host || `127.0.0.1:${PUBLIC_PORT}`,
      },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    }
  );

  proxyReq.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
    }
    res.end(JSON.stringify({ success: false, error: err.message }));
  });

  req.pipe(proxyReq, { end: true });
});

// Forward WebSocket upgrades (Socket.IO) to Express API server
server.on('upgrade', (req, socket, head) => {
  const targetPort = isApiPath(req.url) ? API_PORT : WEB_PORT;
  const upstream = net.connect(targetPort, '127.0.0.1', () => {
    const headerLines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      headerLines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    }
    upstream.write(`${headerLines.join('\r\n')}\r\n\r\n`);
    if (head && head.length) upstream.write(head);
    socket.pipe(upstream);
    upstream.pipe(socket);
  });

  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
});

server.listen(PUBLIC_PORT, '0.0.0.0', () => {
  console.log(`[CampusConnect] Unified server listening on port ${PUBLIC_PORT}`);
});

function shutdown() {
  apiProc.kill('SIGTERM');
  webProc.kill('SIGTERM');
  server.close(() => process.exit(0));
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
