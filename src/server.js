const {createServer} = require('node:http');
const {readFile} = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');

const root = __dirname;
const appBasePath = '/app';
const host = process.env.HOST || '0.0.0.0';
const port = Number(process.env.PORT || 3000);
const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a number between 1 and 65535');
}

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, {Allow: 'GET, HEAD'});
    response.end();
    return;
  }

  let pathname;
  try {
    const url = new URL(request.url, 'http://localhost');
    pathname = decodeURIComponent(url.pathname);
    if (pathname === appBasePath) {
      response.writeHead(308, {Location: `${appBasePath}/${url.search}`});
      response.end();
      return;
    }

    if (pathname.startsWith(`${appBasePath}/`)) {
      pathname = pathname.slice(appBasePath.length);
    }
  } catch {
    response.writeHead(400);
    response.end('Bad request');
    return;
  }

  const requestedFile = pathname === '/' ? 'index.html' : pathname.slice(1);
  const filePath = path.resolve(root, requestedFile);
  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
    response.writeHead(404);
    response.end('Not found');
    return;
  }

  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      'Content-Type':
        contentTypes[path.extname(filePath).toLowerCase()] ||
        'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EISDIR') {
      response.writeHead(404);
      response.end('Not found');
      return;
    }

    console.error('Failed to serve request:', error);
    response.writeHead(500);
    response.end('Internal server error');
  }
});

server.listen(port, host, () => {
  console.log(`Restaurant list listening on ${host}:${port}`);
  if (host === '0.0.0.0') {
    const addresses = Object.values(os.networkInterfaces())
      .flatMap((interfaces) => interfaces || [])
      .filter((address) => !address.internal && address.family === 'IPv4')
      .map((address) => address.address);

    if (addresses.length > 0) {
      const apacheUrls = addresses.map(
        (address) => `http://${address}${appBasePath}/`
      );
      const directUrls = addresses.map(
        (address) => `http://${address}:${port}/`
      );
      console.log(`Apache proxy URLs: ${apacheUrls.join(', ')}`);
      console.log(`Direct Node URLs: ${directUrls.join(', ')}`);
    } else {
      console.log('No non-loopback IPv4 addresses found on this VM.');
    }
  }
});
