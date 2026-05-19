const http = require('http');
const fs = require('fs/promises');
const path = require('path');
const { randomUUID } = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = __dirname;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

const initialStore = {
  sessions: [],
  goals: {
    weeklyMinutes: 300,
    dailyMinutes: 60
  }
};

async function ensureStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });

  try {
    await fs.access(DATA_FILE);
  } catch {
    await writeStore(initialStore);
  }
}

async function readStore() {
  await ensureStore();
  const raw = await fs.readFile(DATA_FILE, 'utf8');
  return JSON.parse(raw);
}

async function writeStore(store) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(store, null, 2));
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function sendError(res, statusCode, message) {
  sendJson(res, statusCode, { error: message });
}

async function readJsonBody(req) {
  let body = '';

  for await (const chunk of req) {
    body += chunk;
    if (body.length > 1_000_000) {
      throw new Error('Request body is too large.');
    }
  }

  if (!body.trim()) {
    return {};
  }

  try {
    return JSON.parse(body);
  } catch {
    throw new Error('Invalid JSON body.');
  }
}

function normalizeSession(input) {
  const subject = String(input.subject || '').trim();
  const duration = Number(input.duration);
  const date = String(input.date || '').trim();
  const notes = String(input.notes || '').trim();
  const mood = String(input.mood || 'focused').trim();

  if (!subject) {
    return { error: 'Subject is required.' };
  }

  if (!Number.isInteger(duration) || duration <= 0 || duration > 1440) {
    return { error: 'Duration must be a whole number between 1 and 1440 minutes.' };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00`))) {
    return { error: 'A valid study date is required.' };
  }

  if (!notes) {
    return { error: 'Notes are required.' };
  }

  return {
    value: {
      subject,
      duration,
      date,
      notes,
      mood: mood || 'focused'
    }
  };
}

function normalizeGoals(input) {
  const weeklyMinutes = Number(input.weeklyMinutes);
  const dailyMinutes = Number(input.dailyMinutes);

  if (!Number.isInteger(weeklyMinutes) || weeklyMinutes < 0 || weeklyMinutes > 10080) {
    return { error: 'Weekly goal must be a whole number between 0 and 10080 minutes.' };
  }

  if (!Number.isInteger(dailyMinutes) || dailyMinutes < 0 || dailyMinutes > 1440) {
    return { error: 'Daily goal must be a whole number between 0 and 1440 minutes.' };
  }

  return { value: { weeklyMinutes, dailyMinutes } };
}

async function handleApi(req, res, url) {
  if (url.pathname === '/api/health') {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (url.pathname === '/api/state' && req.method === 'GET') {
    sendJson(res, 200, await readStore());
    return;
  }

  if (url.pathname === '/api/sessions' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const normalized = normalizeSession(body);

    if (normalized.error) {
      sendError(res, 400, normalized.error);
      return;
    }

    const store = await readStore();
    const now = new Date().toISOString();
    const session = {
      id: randomUUID(),
      ...normalized.value,
      createdAt: now,
      updatedAt: now
    };

    store.sessions.unshift(session);
    await writeStore(store);
    sendJson(res, 201, session);
    return;
  }

  const sessionMatch = url.pathname.match(/^\/api\/sessions\/([^/]+)$/);
  if (sessionMatch && req.method === 'PUT') {
    const body = await readJsonBody(req);
    const normalized = normalizeSession(body);

    if (normalized.error) {
      sendError(res, 400, normalized.error);
      return;
    }

    const store = await readStore();
    const index = store.sessions.findIndex((session) => session.id === sessionMatch[1]);

    if (index === -1) {
      sendError(res, 404, 'Session not found.');
      return;
    }

    store.sessions[index] = {
      ...store.sessions[index],
      ...normalized.value,
      updatedAt: new Date().toISOString()
    };

    await writeStore(store);
    sendJson(res, 200, store.sessions[index]);
    return;
  }

  if (sessionMatch && req.method === 'DELETE') {
    const store = await readStore();
    const initialLength = store.sessions.length;
    store.sessions = store.sessions.filter((session) => session.id !== sessionMatch[1]);

    if (store.sessions.length === initialLength) {
      sendError(res, 404, 'Session not found.');
      return;
    }

    await writeStore(store);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (url.pathname === '/api/goals' && req.method === 'PUT') {
    const body = await readJsonBody(req);
    const normalized = normalizeGoals(body);

    if (normalized.error) {
      sendError(res, 400, normalized.error);
      return;
    }

    const store = await readStore();
    store.goals = normalized.value;
    await writeStore(store);
    sendJson(res, 200, store.goals);
    return;
  }

  sendError(res, 404, 'API route not found.');
}

async function serveStatic(req, res, url) {
  const requestedPath = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  const allowedFiles = new Set(['/index.html', '/style.css', '/script.js']);

  if (!allowedFiles.has(requestedPath)) {
    sendError(res, 404, 'File not found.');
    return;
  }

  const filePath = path.normalize(path.join(PUBLIC_DIR, requestedPath));

  if (!filePath.startsWith(`${PUBLIC_DIR}${path.sep}`)) {
    sendError(res, 403, 'Forbidden.');
    return;
  }

  try {
    const file = await fs.readFile(filePath);
    const contentType = MIME_TYPES[path.extname(filePath)] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(file);
  } catch (error) {
    if (error.code === 'ENOENT') {
      sendError(res, 404, 'File not found.');
      return;
    }

    throw error;
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
      return;
    }

    await serveStatic(req, res, url);
  } catch (error) {
    console.error(error);
    sendError(res, 500, error.message || 'Internal server error.');
  }
});

ensureStore()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Study Tracker running at http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Failed to initialize data store:', error);
    process.exit(1);
  });
