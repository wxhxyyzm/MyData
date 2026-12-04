// ─────────────────────────────────────────────────────────────
// 线上静态服务（零第三方依赖，只用 Node 内置模块）
//
// 为什么不用 `vite build && vite preview`：
// 沙箱要在 60 秒内看到端口起来，而 install + build 那一串很可能超时，
// 2026-10-15 那次发布就是这么失败的（服务没起来，线上直接挂掉）。
// 现在的做法是：构建在本地完成，产物放 site/，沙箱只负责起这个静态服务器 ——
// 无需安装依赖，进程秒起，不受 npm install 快慢影响。
//
// 必须满足的两条托管约定：
//   1. 监听 process.env.PORT
//   2. 绑定 0.0.0.0
// 另外这是 SPA，未知路径要回落到 index.html，直接深链打开 /hall 才不会 404。
// ─────────────────────────────────────────────────────────────
import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = resolve(HERE, 'site');
const PORT = Number(process.env.PORT) || 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

function sendFile(res, filePath, status = 200) {
  const type = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream';
  res.writeHead(status, {
    'Content-Type': type,
    // 静态资源文件名带哈希，可以长缓存；HTML 不能，否则发新版后用户拿不到
    'Cache-Control': extname(filePath) === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
  });
  createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400).end('Bad Request');
    return;
  }

  // 归一化后必须仍在 ROOT 内，防止 ../ 穿越读到项目其它文件
  const target = join(ROOT, normalize(pathname));
  if (target !== ROOT && !target.startsWith(ROOT + sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  let filePath = target;
  if (existsSync(filePath) && statSync(filePath).isDirectory()) filePath = join(filePath, 'index.html');

  // SPA 回落：/hall、/foyer/xxx 这些前端路由没有对应文件
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    // 但带明确扩展名的静态资源（js/css/png…）缺失就该报 404，不能用 HTML 冒充，
    // 否则加载不出来时会变成一句难查的 "Unexpected token '<'"。
    const ext = extname(pathname).toLowerCase();
    if (ext && ext !== '.html') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }
    filePath = join(ROOT, 'index.html');
  }

  if (!existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('未找到 site/index.html —— 请先执行 npm run build');
    return;
  }
  sendFile(res, filePath);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[site] 已启动 http://0.0.0.0:${PORT} → ${ROOT}`);
});
