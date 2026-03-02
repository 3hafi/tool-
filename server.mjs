import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const sources = {
  earthquakes: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson',
  fires: 'https://firms.modaps.eosdis.nasa.gov/mapserver/wfs/Global_24h/MODIS_C6_1_Global_24h.geojson',
  news: 'https://www.reutersagency.com/feed/?best-topics=world&post_type=best',
};

const sourceStatus = {
  earthquakes: { ok: null, lastChecked: null, error: null },
  fires: { ok: null, lastChecked: null, error: null },
  news: { ok: null, lastChecked: null, error: null },
};

function json(res, code, payload) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

async function fetchJson(url, sourceKey) {
  const now = new Date().toISOString();
  try {
    const resp = await fetch(url, { headers: { 'User-Agent': 'OpenWatch/1.0' } });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    sourceStatus[sourceKey] = { ok: true, lastChecked: now, error: null };
    return data;
  } catch (e) {
    sourceStatus[sourceKey] = { ok: false, lastChecked: now, error: String(e.message || e) };
    throw e;
  }
}

function parseRssItems(xml) {
  const items = [];
  const rx = /<item>([\s\S]*?)<\/item>/g;
  let m;
  while ((m = rx.exec(xml)) !== null && items.length < 15) {
    const block = m[1];
    const title = (block.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1] || block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || 'Untitled').trim();
    const link = (block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '#').trim();
    const pubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || '').trim();
    items.push({ title, link, pubDate });
  }
  return items;
}

async function fetchNews() {
  const now = new Date().toISOString();
  try {
    const resp = await fetch(sources.news, { headers: { 'User-Agent': 'OpenWatch/1.0' } });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const xml = await resp.text();
    const items = parseRssItems(xml);
    sourceStatus.news = { ok: true, lastChecked: now, error: null };
    return items;
  } catch (e) {
    sourceStatus.news = { ok: false, lastChecked: now, error: String(e.message || e) };
    throw e;
  }
}

async function serveStatic(req, res, reqPath) {
  const cleanPath = reqPath === '/' ? '/index.html' : reqPath;
  const targetPath = path.join(__dirname, cleanPath);
  if (!targetPath.startsWith(__dirname)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  try {
    const info = await stat(targetPath);
    if (!info.isFile()) throw new Error('not a file');
    const body = await readFile(targetPath);
    const ext = path.extname(targetPath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host}`);

  if (url.pathname === '/api/earthquakes') {
    try {
      const data = await fetchJson(sources.earthquakes, 'earthquakes');
      return json(res, 200, data);
    } catch {
      return json(res, 502, { error: 'earthquakes_source_unavailable' });
    }
  }

  if (url.pathname === '/api/fires') {
    try {
      const data = await fetchJson(sources.fires, 'fires');
      return json(res, 200, data);
    } catch {
      return json(res, 502, { error: 'fires_source_unavailable' });
    }
  }

  if (url.pathname === '/api/news') {
    try {
      const items = await fetchNews();
      return json(res, 200, { items });
    } catch {
      return json(res, 502, { error: 'news_source_unavailable', items: [] });
    }
  }

  if (url.pathname === '/api/status') {
    return json(res, 200, sourceStatus);
  }

  if (url.pathname === '/api/health') {
    return json(res, 200, { ok: true, service: 'openwatch', uptimeSec: Math.round(process.uptime()) });
  }

  return serveStatic(req, res, url.pathname);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`OpenWatch running on http://0.0.0.0:${PORT}`);
});
