import {createReadStream} from 'node:fs';
import {createServer} from 'node:http';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const webDirectory = dirname(fileURLToPath(import.meta.url));
const publicFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
]);
const port = Number(process.env.PORT || 4173);

const server = createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, {'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD'});
    response.end('Method not allowed');
    return;
  }

  const pathname = new URL(request.url || '/', 'http://localhost').pathname;
  const file = publicFiles.get(pathname);
  if (!file) {
    response.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
    response.end('Not found');
    return;
  }

  const [filename, contentType] = file;
  response.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });

  if (request.method === 'HEAD') {
    response.end();
    return;
  }

  const stream = createReadStream(join(webDirectory, filename));
  stream.on('error', (error) => {
    console.error(`Unable to serve ${filename}:`, error);
    if (!response.headersSent) {
      response.writeHead(500, {'Content-Type': 'text/plain; charset=utf-8'});
      response.end('Unable to load the image short maker.');
    } else {
      response.destroy(error);
    }
  });
  stream.pipe(response);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Image short maker is running at http://127.0.0.1:${port}`);
});
