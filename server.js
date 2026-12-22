#!/usr/bin/env node
// Portfolio server: serves the website and the admin API. Uses only Node.js built-ins (Node 18+).
// Run:  ADMIN_PASSWORD=your-password node server.js   then open http://localhost:3000
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const DATA = path.join(ROOT, 'data');
const UPLOADS = path.join(ROOT, 'uploads');
const PORT = process.env.PORT || 3000;
const PASSWORD = process.env.ADMIN_PASSWORD || 'change-me';
const MAX_BYTES = 1024 * 1024 * 1024; // 1 GB per file

if (!process.env.ADMIN_PASSWORD) console.warn('\nWARNING: ADMIN_PASSWORD is not set, so the default "change-me" is in use. Set it before going live.\n');
fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(UPLOADS, { recursive: true });

const PROJECTS_FILE = path.join(DATA, 'projects.json');
const SETTINGS_FILE = path.join(DATA, 'settings.json');
const readJSON = (f, fallback) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fallback; } };
const writeJSON = (f, obj) => { const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(obj, null, 2)); fs.renameSync(tmp, f); };

let db = readJSON(PROJECTS_FILE, { projects: [] });
let settings = readJSON(SETTINGS_FILE, { profile: '/assets/profile.jpg' });
const saveDb = () => writeJSON(PROJECTS_FILE, db);
const saveSettings = () => writeJSON(SETTINGS_FILE, settings);

const CATEGORIES = {
  graphic: ['posters', 'ads', 'social', 'graphic', 'photo'],
  video: ['promotional', 'institutional', 'cinematic', 'reels', 'motion', 'creative'],
};
const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
const VIDEO_TYPES = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.json': 'application/json' };
const sessions = new Set();

const sendJSON = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const readJSONBody = (req) => new Promise((resolve, reject) => {
  let raw = ''; req.on('data', (c) => (raw += c));
  req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); } });
  req.on('error', reject);
});
const authorized = (req) => { const h = req.headers.authorization || ''; return h.startsWith('Bearer ') && sessions.has(h.slice(7)); };
const dec = (v) => { try { return decodeURIComponent(v || ''); } catch { return v || ''; } };
const safeUnlink = (rel) => { if (rel && rel.startsWith('/uploads/')) fs.unlink(path.join(ROOT, rel), () => {}); };

// Streams a raw request body straight to disk, accepting only the listed content types.
function storeUpload(req, res, allowed, baseName, onSaved) {
  const mime = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  const ext = allowed[mime];
  if (!ext) { req.resume(); return sendJSON(res, 400, { error: `File type "${mime || 'unknown'}" is not supported here` }); }
  if (+req.headers['content-length'] > MAX_BYTES) { req.resume(); return sendJSON(res, 413, { error: 'File is larger than 1 GB' }); }
  const name = `${baseName}.${ext}`;
  const out = fs.createWriteStream(path.join(UPLOADS, name));
  out.on('error', () => sendJSON(res, 500, { error: 'Could not save the file' }));
  out.on('finish', () => onSaved({ file: `/uploads/${name}` }));
  req.pipe(out);
}

async function handleApi(req, res, pathname) {
  const { method } = req;
  if (method === 'GET' && pathname === '/api/projects') {
    return sendJSON(res, 200, { projects: [...db.projects].sort((a, b) => b.createdAt - a.createdAt) });
  }
  if (method === 'GET' && pathname === '/api/settings') return sendJSON(res, 200, settings);

  if (method === 'POST' && pathname === '/api/login') {
    const body = await readJSONBody(req).catch(() => ({}));
    if (body.password !== PASSWORD) return sendJSON(res, 401, { error: 'Incorrect password' });
    const token = crypto.randomBytes(24).toString('hex');
    sessions.add(token);
    return sendJSON(res, 200, { token });
  }
  if (method === 'POST' && pathname === '/api/logout') {
    sessions.delete((req.headers.authorization || '').slice(7));
    return sendJSON(res, 200, { ok: true });
  }

  if (!authorized(req)) { req.resume(); return sendJSON(res, 401, { error: 'Please log in to the admin' }); }

  // Create a project (the raw file is the request body)
  if (method === 'POST' && pathname === '/api/projects') {
    const section = req.headers['x-section'];
    if (!CATEGORIES[section]) { req.resume(); return sendJSON(res, 400, { error: 'Unknown section' }); }
    const category = req.headers['x-category'];
    if (!CATEGORIES[section].includes(category)) { req.resume(); return sendJSON(res, 400, { error: 'Choose a valid category' }); }
    const id = crypto.randomBytes(6).toString('hex');
    const allowed = section === 'video' ? VIDEO_TYPES : IMAGE_TYPES;
    return storeUpload(req, res, allowed, id, ({ file }) => {
      const project = {
        id, section, category,
        title: dec(req.headers['x-title']).trim().slice(0, 200) || 'Untitled',
        description: dec(req.headers['x-description']).trim().slice(0, 2000),
        file, kind: section === 'video' ? 'video' : 'image',
        width: +req.headers['x-width'] || 0, height: +req.headers['x-height'] || 0,
        thumb: '', createdAt: Date.now(),
      };
      db.projects.push(project); saveDb();
      sendJSON(res, 201, { project });
    });
  }

  // Project routes: /api/projects/:id, /api/projects/:id/file, /api/projects/:id/thumb
  const m = /^\/api\/projects\/([a-f0-9]{12})(?:\/(file|thumb))?$/.exec(pathname);
  if (m) {
    const project = db.projects.find((x) => x.id === m[1]);
    if (!project) { req.resume(); return sendJSON(res, 404, { error: 'Project not found' }); }
    const sub = m[2];

    if (method === 'POST' && sub === 'thumb') {
      return storeUpload(req, res, IMAGE_TYPES, `${project.id}-thumb-${Date.now()}`, ({ file }) => {
        safeUnlink(project.thumb); project.thumb = file; saveDb();
        sendJSON(res, 200, { project });
      });
    }
    if (method === 'PUT' && sub === 'file') {
      const allowed = project.kind === 'video' ? VIDEO_TYPES : IMAGE_TYPES;
      return storeUpload(req, res, allowed, `${project.id}-${Date.now()}`, ({ file }) => {
        safeUnlink(project.file);
        project.file = file;
        project.width = +req.headers['x-width'] || 0;
        project.height = +req.headers['x-height'] || 0;
        saveDb(); sendJSON(res, 200, { project });
      });
    }
    if (method === 'PATCH' && !sub) {
      const body = await readJSONBody(req).catch(() => null);
      if (!body) return sendJSON(res, 400, { error: 'Invalid data' });
      if (body.title !== undefined) project.title = String(body.title).trim().slice(0, 200) || project.title;
      if (body.description !== undefined) project.description = String(body.description).trim().slice(0, 2000);
      if (body.category !== undefined) {
        if (!CATEGORIES[project.section].includes(body.category)) return sendJSON(res, 400, { error: 'Invalid category' });
        project.category = body.category;
      }
      saveDb();
      return sendJSON(res, 200, { project });
    }
    if (method === 'DELETE' && !sub) {
      safeUnlink(project.file); safeUnlink(project.thumb);
      db.projects = db.projects.filter((x) => x !== project); saveDb();
      return sendJSON(res, 200, { ok: true });
    }
    req.resume(); return sendJSON(res, 405, { error: 'Method not allowed' });
  }

  // Profile photo
  if (method === 'PUT' && pathname === '/api/settings/profile') {
    return storeUpload(req, res, IMAGE_TYPES, `profile-${Date.now()}`, ({ file }) => {
      safeUnlink(settings.profile);
      settings.profile = file; saveSettings();
      sendJSON(res, 200, settings);
    });
  }

  req.resume();
  return sendJSON(res, 404, { error: 'Not found' });
}

// Only the public site and the uploads folder are served. data/ and server code are never exposed.
const PUBLIC = /^\/(index\.html|admin\.html|assets\/|uploads\/)/;
function serveStatic(req, res, pathname) {
  const p = pathname === '/' ? '/index.html' : pathname;
  if (!PUBLIC.test(p)) return sendJSON(res, 404, { error: 'Not found' });
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT + path.sep)) return sendJSON(res, 404, { error: 'Not found' });
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return sendJSON(res, 404, { error: 'Not found' });
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' };
    // Range support so videos can be previewed, scrubbed and played in all browsers
    const r = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
    if (r && (r[1] || r[2])) {
      const start = r[1] ? +r[1] : Math.max(0, st.size - +r[2]);
      const end = r[1] && r[2] ? Math.min(+r[2], st.size - 1) : st.size - 1;
      if (start > end || start >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
      res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { ...headers, 'Content-Length': st.size });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    const decoded = decodeURIComponent(pathname);
    if (decoded.startsWith('/api/')) return await handleApi(req, res, decoded);
    if (req.method !== 'GET' && req.method !== 'HEAD') { req.resume(); return sendJSON(res, 405, { error: 'Method not allowed' }); }
    return serveStatic(req, res, decoded);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) sendJSON(res, 500, { error: 'Server error' });
  }
});
server.requestTimeout = 0; // allow long video uploads
server.timeout = 0;
server.listen(PORT, () => console.log(`Portfolio: http://localhost:${PORT}\nAdmin:     http://localhost:${PORT}/admin.html`));
