// Cloudflare Worker - AyakaUI Download Proxy
// Deploy: wrangler deploy worker.js

const GITLAB_PROJECT = "ruri%2Fayaka-releases";
const GITLAB_API = `https://gitlab.com/api/v4/projects/${GITLAB_PROJECT}`;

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

    // Determine package version (zip name without .zip)
    let packageVersion = await getPackageVersion(device, branch, file, env);

    if (!packageVersion) {
      return new Response("Package not found", { status: 404 });
    }

    // GitLab generic package download URL format
    const target = `${GITLAB_API}/packages/generic/builds/${packageVersion}/${file}`;

    const headers = new Headers();
    headers.set('User-Agent', 'AyakaUI-Download-Proxy');

    if (env.GITLAB_TOKEN) {
      headers.set('Authorization', `Bearer ${env.GITLAB_TOKEN}`);
    }

    const range = request.headers.get('Range');
    if (range) headers.set('Range', range);

    const response = await fetch(target, { headers });

    const responseHeaders = new Headers();
    ['content-type', 'content-length', 'content-range', 'accept-ranges', 'cache-control', 'etag', 'last-modified', 'content-disposition', 'x-checksum-sha256'].forEach(h => {
      const val = response.headers.get(h);
      if (val) responseHeaders.set(h, val);
    });

    responseHeaders.set('Access-Control-Allow-Origin', '*');
    responseHeaders.set('Access-Control-Allow-Methods', 'GET, HEAD');
    responseHeaders.set('Access-Control-Allow-Headers', 'Range');

    if (request.method === 'HEAD') {
      return new Response(null, { status: response.status, headers: responseHeaders });
    }

    return new Response(response.body, { status: response.status, headers: responseHeaders });
  }
};

async function getPackageVersion(device, branch, file, env) {
  // If it's a zip file, package version = filename without .zip
  if (file.endsWith('.zip')) {
    return file.slice(0, -4);
  }

  // For additional images, find the latest package for this device
  const packagesUrl = `${GITLAB_API}/packages?package_type=generic&order_by=created_at&sort=desc&per_page=50`;
  const headers = new Headers();
  if (env.GITLAB_TOKEN) {
    headers.set('Authorization', `Bearer ${env.GITLAB_TOKEN}`);
  }

  const response = await fetch(packagesUrl, { headers });
  if (!response.ok) return null;

  const packages = await response.json();
  
  // Find package matching device and branch (version contains device name)
  // Format: AyakaUI_{device}-GAPPS-17.0-{date}-{time}
  const targetPrefix = `AyakaUI_${device}-`;
  
  for (const pkg of packages) {
    if (pkg.name === 'builds' && pkg.version.startsWith(targetPrefix)) {
      // Check if this package has the requested file
      const files = await getPackageFiles(pkg.id, env);
      if (files.some(f => f.file_name === file)) {
        return pkg.version;
      }
    }
  }

  return null;
}

async function getPackageFiles(packageId, env) {
  const url = `${GITLAB_API}/packages/${packageId}/package_files`;
  const headers = new Headers();
  if (env.GITLAB_TOKEN) {
    headers.set('Authorization', `Bearer ${env.GITLAB_TOKEN}`);
  }
  const response = await fetch(url, { headers });
  if (!response.ok) return [];
  return response.json();
}