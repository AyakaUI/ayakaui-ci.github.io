// Cloudflare Worker - AyakaUI Download Proxy
// Deploy: wrangler deploy worker.js

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    // /d/{branch}/{device}/{file}
    const match = path.match(/^\/d\/([^/]+)\/([^/]+)\/(.+)$/);
    if (!match) {
      return new Response("Not found", { status: 404 });
    }

    const [, branch, device, file] = match;
    const target = `https://gitlab.com/api/v4/projects/ruri%2Fayaka-releases/packages/generic/builds/${branch}/${device}/${file}`;

    // Proxy headers
    const headers = new Headers();
    headers.set('User-Agent', 'AyakaUI-Download-Proxy');

    // Range requests support
    const range = request.headers.get('Range');
    if (range) headers.set('Range', range);

    const response = await fetch(target, { headers });

    // Pass through relevant headers
    const responseHeaders = new Headers();
    ['content-type', 'content-length', 'content-range', 'accept-ranges', 'cache-control', 'etag', 'last-modified'].forEach(h => {
      const val = response.headers.get(h);
      if (val) responseHeaders.set(h, val);
    });

    // CORS
    responseHeaders.set('Access-Control-Allow-Origin', '*');
    responseHeaders.set('Access-Control-Allow-Methods', 'GET, HEAD');
    responseHeaders.set('Access-Control-Allow-Headers', 'Range');

    if (request.method === 'HEAD') {
      return new Response(null, { status: response.status, headers: responseHeaders });
    }

    return new Response(response.body, { status: response.status, headers: responseHeaders });
  }
};