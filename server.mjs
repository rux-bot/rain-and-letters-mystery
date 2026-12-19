import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 4173;
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

function sendText(res, statusCode, message, method = 'GET', extraHeaders = {}) {
  const body = Buffer.from(message, 'utf8');
  res.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-cache',
    ...extraHeaders
  });
  if (method === 'HEAD') {
    res.end();
  } else {
    res.end(body);
  }
}

function parseRangeHeader(rangeHeader, totalSize) {
  if (typeof rangeHeader !== 'string' || !rangeHeader.startsWith('bytes=')) {
    return null;
  }

  const spec = rangeHeader.slice('bytes='.length).split(',')[0].trim();
  const dashIndex = spec.indexOf('-');
  if (dashIndex === -1) {
    return { invalid: true };
  }

  const startStr = spec.slice(0, dashIndex).trim();
  const endStr = spec.slice(dashIndex + 1).trim();

  if (totalSize === 0) {
    return { invalid: true };
  }

  let start;
  let end;

  if (startStr === '') {
    const suffixLength = Number(endStr);
    if (!Number.isInteger(suffixLength) || suffixLength <= 0) {
      return { invalid: true };
    }
    start = Math.max(0, totalSize - suffixLength);
    end = totalSize - 1;
  } else {
    start = Number(startStr);
    end = endStr === '' ? totalSize - 1 : Number(endStr);
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end < start ||
      start >= totalSize
    ) {
      return { invalid: true };
    }
    end = Math.min(end, totalSize - 1);
  }

  return { invalid: false, start, end };
}

const server = http.createServer(async (req, res) => {
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    sendText(res, 405, '405 Method Not Allowed', method, {
      Allow: 'GET, HEAD'
    });
    return;
  }

  const rawUrlPath = (req.url || '/').split('?')[0].split('#')[0];

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(rawUrlPath);
  } catch {
    sendText(res, 400, '400 Bad Request', method);
    return;
  }

  if (decodedPath.includes('\0')) {
    sendText(res, 400, '400 Bad Request', method);
    return;
  }

  const normalizedUrlPath = decodedPath === '/' ? '/index.html' : decodedPath;
  const relativePath = normalizedUrlPath.replace(/^[/\\]+/, '');
  let resolvedPath = path.resolve(rootDir, relativePath);

  if (resolvedPath !== rootDir && !resolvedPath.startsWith(rootDir + path.sep)) {
    sendText(res, 403, '403 Forbidden', method);
    return;
  }

  let stats;
  try {
    stats = await fs.promises.stat(resolvedPath);
  } catch {
    sendText(res, 404, '404 Not Found', method);
    return;
  }

  if (stats.isDirectory()) {
    const indexPath = path.join(resolvedPath, 'index.html');
    if (!indexPath.startsWith(rootDir + path.sep)) {
      sendText(res, 403, '403 Forbidden', method);
      return;
    }
    try {
      const indexStats = await fs.promises.stat(indexPath);
      if (!indexStats.isFile()) {
        sendText(res, 404, '404 Not Found', method);
        return;
      }
      resolvedPath = indexPath;
      stats = indexStats;
    } catch {
      sendText(res, 404, '404 Not Found', method);
      return;
    }
  } else if (!stats.isFile()) {
    sendText(res, 404, '404 Not Found', method);
    return;
  }

  const ext = path.extname(resolvedPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const totalSize = stats.size;
  const rangeHeader = req.headers.range;

  if (rangeHeader) {
    const parsedRange = parseRangeHeader(rangeHeader, totalSize);
    if (!parsedRange) {
      // Unrecognized range unit; fall back to full 200 response per RFC 9110.
    } else if (parsedRange.invalid) {
      res.writeHead(416, {
        'Content-Range': `bytes */${totalSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': 0
      });
      res.end();
      return;
    } else {
      const { start, end } = parsedRange;
      const chunkLength = end - start + 1;
      res.writeHead(206, {
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Content-Range': `bytes ${start}-${end}/${totalSize}`,
        'Content-Length': chunkLength,
        'Cache-Control': 'no-cache'
      });

      if (method === 'HEAD') {
        res.end();
        return;
      }

      const stream = fs.createReadStream(resolvedPath, { start, end });
      stream.on('error', () => {
        if (!res.headersSent) {
          sendText(res, 500, '500 Internal Server Error', method);
        } else {
          res.destroy();
        }
      });
      stream.pipe(res);
      return;
    }
  }

  res.writeHead(200, {
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Content-Length': totalSize,
    'Cache-Control': 'no-cache'
  });

  if (method === 'HEAD' || totalSize === 0) {
    res.end();
    return;
  }

  const stream = fs.createReadStream(resolvedPath);
  stream.on('error', () => {
    if (!res.headersSent) {
      sendText(res, 500, '500 Internal Server Error', method);
    } else {
      res.destroy();
    }
  });
  stream.pipe(res);
});

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error(
      `[server] 端口 ${PORT} 已被占用 (EADDRINUSE)。请关闭占用 http://${HOST}:${PORT} 的程序，或通过环境变量 PORT=<其他端口> 指定端口后重试。`
    );
    process.exit(1);
  }
  console.error(`[server] 服务器启动失败: ${err?.message || err}`);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`[server] 《雨夜回信：旧书店的第十七封信》本地服务已启动：http://${HOST}:${PORT}`);
  console.log('[server] 按 Ctrl+C 可停止服务。');
});

function shutdown() {
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
