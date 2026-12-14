const CATALOG = 'system/catalog.json';
const SINGLE_UPLOAD_BYTES = 90 * 1024 * 1024;
const PART_BYTES = 32 * 1024 * 1024;
const MAX_BYTES = PART_BYTES * 10_000;
const MULTIPART_SECONDS = 24 * 60 * 60;
const ROOT = 'root';
const SESSION_WINDOW_SECONDS = 60 * 60;
const ID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const IMAGE = /^image\/(?:png|jpeg|gif|webp|avif)$/i;
const encoder = new TextEncoder();
const json = (body, status = 200) => Response.json(body, { status, headers: {
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
} });
const transferHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, PUT, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Range',
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; sandbox",
};
const objectKey = (id) => 'objects/' + id;
const stamp = () => new Date().toISOString();
class DriveError extends Error {}
class PendingUploadError extends DriveError {
  constructor(id) {
    super('Un import du même nom est déjà engagé.');
    this.id = id;
  }
}
const bad = (error) => { throw new DriveError(error); };
const waitBetweenWrites = (attempt) => new Promise((resolve) => setTimeout(resolve, 200 * (attempt + 1) + Math.random() * 100));

const keyFor = (secret) => crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const hex = (buffer) => Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');

const read = async (bucket) => {
  const object = await bucket.get(CATALOG);
  return { entries: object ? await object.json() : [], etag: object?.etag };
};

const change = async (bucket, update) => {
  for (let attempt = 0; attempt < 6; attempt++) {
    const { entries, etag } = await read(bucket);
    const result = update(entries);
    try {
      if (await bucket.put(CATALOG, JSON.stringify(entries), {
        onlyIf: etag ? { etagMatches: etag } : { etagDoesNotMatch: '*' },
        httpMetadata: { contentType: 'application/json' },
      })) return result;
    } catch (error) {
      if (!/429|rate limit|too many|slow.?down|10058/i.test(String(error))) throw error;
    }
    await waitBetweenWrites(attempt);
  }
  return bad('Modifications simultanées. Réessaie.');
};

const clean = (value) => {
  if (typeof value !== 'string') return bad('Nom invalide.');
  const name = value.trim().normalize('NFC');
  if (!name || name === '.' || name === '..' || name.length > 200 ||
      /[\/\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(name)) return bad('Choisis un nom sans barre oblique ni caractère de contrôle.');
  return name;
};
const indexEntries = (entries) => new Map(entries.map((entry) => [entry.id, entry]));
const visible = (entry, index) => {
  for (let current = entry; current; current = index.get(current.parent)) {
    if (current.trashedAt || current.pendingUntil) return false;
  }
  return true;
};
const folderAt = (id, index) => {
  if (id === ROOT) return null;
  const entry = index.get(id);
  if (!entry || entry.kind !== 'folder' || !visible(entry, index)) return bad('Dossier introuvable.');
  return entry;
};
const occupiedName = (entries, parent, name, except) => {
  const lower = name.toLocaleLowerCase('fr');
  return entries.find((entry) => entry.id !== except && entry.parent === parent &&
    !entry.trashedAt && (!entry.pendingUntil || entry.pendingUntil > Date.now()) &&
    entry.name.toLocaleLowerCase('fr') === lower);
};
const ensureUnique = (entries, parent, name, except) => {
  if (occupiedName(entries, parent, name, except)) return bad('Ce nom existe déjà dans le dossier.');
};
const ensureUploadName = (conflict) => {
  if (conflict?.uploadId) throw new PendingUploadError(conflict.id);
  if (conflict) return bad('Ce nom existe déjà dans le dossier.');
};
const ancestors = (id, index) => {
  const chain = [];
  for (let entry = index.get(id); entry; entry = index.get(entry.parent)) chain.unshift({ id: entry.id, name: entry.name });
  return chain;
};
const viewEntry = (entry, index) => {
  const { id, parent, kind, name, size, mime, updatedAt, trashedAt } = entry;
  return { id, parent, kind, name, size, mime, updatedAt, trashedAt,
    path: [...ancestors(parent, index).map(({ name }) => name), name].join('/') };
};
const newEntry = (parent, name, kind) => ({ id: crypto.randomUUID(), parent, name, kind, updatedAt: stamp() });

const makeSession = async (secret) => {
  const expiry = Math.floor(Date.now() / 1000) + SESSION_WINDOW_SECONDS;
  const nonce = crypto.randomUUID();
  const content = 'session:' + expiry + ':' + nonce;
  const signature = hex(await crypto.subtle.sign('HMAC', await keyFor(secret), encoder.encode(content)));
  return [expiry, nonce, signature].join('.');
};

const validSession = async (secret, value) => {
  const [expires, nonce, signature, extra] = value.split('.');
  if (extra !== undefined || !/^\d+$/.test(expires) || Number(expires) < Date.now() / 1000 ||
      !ID.test(nonce) || !signature || !/^[0-9a-f]{64}$/.test(signature)) return false;
  const bytes = Uint8Array.from(signature.match(/../g), (part) => parseInt(part, 16));
  return crypto.subtle.verify('HMAC', await keyFor(secret), bytes, encoder.encode('session:' + expires + ':' + nonce));
};

const grant = async (origin, secret, id, type, seconds) => {
  const expires = Math.floor(Date.now() / 1000) + seconds;
  const sig = hex(await crypto.subtle.sign('HMAC', await keyFor(secret), encoder.encode([id, type, expires].join(':'))));
  const url = new URL('/transfer/' + id, origin);
  url.search = new URLSearchParams({ type, expires, sig }).toString();
  return url.href;
};
const verifyGrant = async (secret, id, url) => {
  const type = url.searchParams.get('type');
  const expires = Number(url.searchParams.get('expires'));
  const sig = url.searchParams.get('sig');
  if (!['upload', 'multipart', 'download', 'preview'].includes(type) || !Number.isSafeInteger(expires) ||
      expires < Date.now() / 1000 || !sig || !/^[a-f0-9]{64}$/.test(sig)) return null;
  const bytes = Uint8Array.from(sig.match(/../g), (part) => parseInt(part, 16));
  return await crypto.subtle.verify('HMAC', await keyFor(secret), bytes, encoder.encode([id, type, expires].join(':'))) ? type : null;
};
const transferError = (error, status) => Response.json({ error }, { status, headers: transferHeaders });

const finishUpload = async (bucket, id) => {
  const object = await bucket.head(objectKey(id));
  return change(bucket, (entries) => {
    const index = indexEntries(entries);
    const entry = index.get(id);
    if (!entry || entry.kind !== 'file' || !object || object.size !== entry.size) return bad('Le dépôt est incomplet.');
    if (entry.pendingUntil) {
      if (entry.pendingUntil < Date.now()) return bad('Dépôt expiré.');
      folderAt(entry.parent, index);
      ensureUnique(entries, entry.parent, entry.name, id);
      delete entry.pendingUntil;
      delete entry.uploadId;
      entry.updatedAt = stamp();
    }
    if (!visible(entry, index)) return bad('Fichier introuvable.');
    return { id };
  });
};

const receive = async (request, env, entry) => {
  if (!entry.pendingUntil || entry.pendingUntil < Date.now()) return transferError('Dépôt expiré ou déjà validé.', 409);
  if (request.headers.get('Content-Length') !== String(entry.size) || entry.size > SINGLE_UPLOAD_BYTES) {
    return transferError('La taille du fichier a changé.', 400);
  }
  const object = await env.FILES.put(objectKey(entry.id), request.body ?? new Uint8Array(), {
    onlyIf: { etagDoesNotMatch: '*' },
  });
  if (!object) return transferError('Ce dépôt a déjà reçu un fichier.', 409);
  await finishUpload(env.FILES, entry.id);
  return new Response(null, { status: 204, headers: transferHeaders });
};

const abortMultipart = async (bucket, entry) => {
  const key = objectKey(entry.id);
  if (await bucket.head(key)) return false;
  try {
    await bucket.resumeMultipartUpload(key, entry.uploadId).abort();
  } catch (error) {
    if (!/\(10024\)$/.test(String(error))) throw error;
  }
  if (await bucket.head(key)) return false;
  await change(bucket, (entries) => {
    const position = entries.findIndex(({ id, uploadId }) => id === entry.id && uploadId === entry.uploadId);
    if (position !== -1) entries.splice(position, 1);
  });
  return true;
};

const receiveMultipart = async (request, env, url, entry) => {
  const bucket = env.FILES;
  const key = objectKey(entry.id);
  if (request.method === 'POST' && !entry.pendingUntil) {
    return new Response(null, { status: 204, headers: transferHeaders });
  }
  if (!entry.uploadId || !entry.pendingUntil || entry.pendingUntil < Date.now()) {
    return transferError('Dépôt expiré ou déjà validé.', 409);
  }
  const upload = bucket.resumeMultipartUpload(key, entry.uploadId);
  const count = Math.ceil(entry.size / PART_BYTES);
  if (request.method === 'PUT') {
    const partNumber = Number(url.searchParams.get('part'));
    if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > count) {
      return transferError('Numéro de morceau invalide.', 400);
    }
    const length = Math.min(PART_BYTES, entry.size - (partNumber - 1) * PART_BYTES);
    if (!request.body || request.headers.get('Content-Length') !== String(length)) {
      return transferError('Taille de morceau invalide.', 400);
    }
    return Response.json(await upload.uploadPart(partNumber, request.body), { headers: transferHeaders });
  }
  if (request.method === 'DELETE') {
    if (!await abortMultipart(bucket, entry)) return transferError('Ce dépôt a déjà reçu le fichier.', 409);
  } else {
    if (!await bucket.head(key)) {
      const length = Number(request.headers.get('Content-Length'));
      if (!Number.isSafeInteger(length) || length < 1 || length > count * 600 + 20) {
        return transferError('Liste de morceaux invalide.', 400);
      }
      const parts = await request.json().catch(() => null);
      if (!Array.isArray(parts) || parts.length !== count || !parts.every((part, index) =>
        part?.partNumber === index + 1 && typeof part.etag === 'string' && /^[!-~]{1,512}$/.test(part.etag))) {
        return transferError('Liste de morceaux invalide.', 400);
      }
      try {
        await upload.complete(parts.map(({ partNumber, etag }) => ({ partNumber, etag })));
      } catch (error) {
        if (!await bucket.head(key)) throw error;
      }
    }
    await finishUpload(bucket, entry.id);
  }
  return new Response(null, { status: 204, headers: transferHeaders });
};

const requestedRange = (value, size) => {
  const range = /^bytes=(\d*)-(\d*)$/.exec(value ?? '');
  if (!range || !(range[1] || range[2])) return undefined;
  const offset = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (offset >= size || end < offset) return null;
  return { offset, length: end - offset + 1 };
};

const transfer = async (request, env, url) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: transferHeaders });
  const id = url.pathname.slice('/transfer/'.length);
  const type = ID.test(id) && await verifyGrant(env.DRIVE_LINK_SECRET, id, url);
  const methods = { upload: ['PUT'], multipart: ['PUT', 'POST', 'DELETE'], download: ['GET', 'HEAD'], preview: ['GET', 'HEAD'] };
  if (!type || !methods[type].includes(request.method)) return transferError('Lien expiré ou invalide.', 403);
  const { entries } = await read(env.FILES);
  const index = indexEntries(entries);
  const entry = index.get(id);
  if (!entry || entry.kind !== 'file') return transferError('Fichier introuvable.', 404);
  if (type === 'upload') return receive(request, env, entry);
  if (type === 'multipart') return receiveMultipart(request, env, url, entry);
  if (!visible(entry, index)) return transferError('Fichier introuvable.', 404);
  const key = objectKey(entry.objectId ?? id);
  const head = request.method === 'HEAD';
  const ifRange = request.headers.get('If-Range');
  const canRange = !head && (!ifRange || (await env.FILES.head(key))?.httpEtag === ifRange);
  const range = canRange ? requestedRange(request.headers.get('Range'), entry.size) : undefined;
  if (range === null) return new Response(null, { status: 416, headers: {
    ...transferHeaders, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes */${entry.size}`,
  } });
  const object = head ? await env.FILES.head(key) : await env.FILES.get(key, range && { range });
  if (!object) return transferError('Fichier introuvable.', 404);
  const preview = type === 'preview' && IMAGE.test(entry.mime);
  const filename = encodeURIComponent(entry.name).replace(/['()*]/g, (char) => '%' + char.charCodeAt(0).toString(16).toUpperCase());
  return new Response(head ? null : object.body, { status: range ? 206 : 200, headers: {
    ...transferHeaders,
    'Content-Type': preview ? entry.mime : 'application/octet-stream',
    'Content-Disposition': preview ? 'inline' : "attachment; filename*=UTF-8''" + filename,
    'Accept-Ranges': 'bytes',
    'ETag': object.httpEtag,
    'Content-Length': String(range?.length ?? object.size),
    ...(range && { 'Content-Range': `bytes ${range.offset}-${range.offset + range.length - 1}/${object.size}` }),
  } });
};

const operate = async (body, env, origin) => {
  const { action, id, parent = ROOT } = body;
  if (action === 'list' || action === 'links') {
    const { entries } = await read(env.FILES);
    const index = indexEntries(entries);
    if (action === 'links') {
      const current = index.get(id);
      if (!current || current.kind !== 'file' || !visible(current, index)) return bad('Fichier introuvable.');
      return {
        download: await grant(origin, env.DRIVE_LINK_SECRET, id, 'download', current.size > SINGLE_UPLOAD_BYTES ? MULTIPART_SECONDS : 300),
        preview: IMAGE.test(current.mime) ? await grant(origin, env.DRIVE_LINK_SECRET, id, 'preview', 300) : null,
      };
    }
    const search = typeof body.search === 'string' ? body.search.trim().slice(0, 250).toLocaleLowerCase('fr') : '';
    if (!body.trash && !search) folderAt(parent, index);
    const listed = body.trash
      ? entries.filter((entry) => entry.trashedAt && !entry.pendingUntil)
      : entries.filter((entry) => visible(entry, index) && (search ? entry.name.toLocaleLowerCase('fr').includes(search) : entry.parent === parent));
    return {
      entries: listed.map((entry) => viewEntry(entry, index)),
      breadcrumbs: body.trash || search ? [] : ancestors(parent, index),
      folders: entries.filter((entry) => entry.kind === 'folder' && visible(entry, index)).map((entry) => viewEntry(entry, index)),
      maxBytes: MAX_BYTES,
    };
  }
  if (action === 'mkdir' || action === 'prepare') {
    const name = clean(body.name);
    const entry = newEntry(parent, name, action === 'mkdir' ? 'folder' : 'file');
    let upload;
    let seconds = 900;
    if (action === 'prepare') {
      if (!Number.isSafeInteger(body.size) || body.size < 0 || body.size > MAX_BYTES) {
        return bad('Taille invalide. Ce Drive accepte jusqu’à 312,5 Gio par fichier.');
      }
      const { entries } = await read(env.FILES);
      folderAt(parent, indexEntries(entries));
      const conflict = occupiedName(entries, parent, name);
      if (body.restart !== undefined && conflict) {
        if (!conflict.uploadId) return bad('Ce nom existe déjà dans le dossier.');
        if (conflict.id !== body.restart) {
          return bad('L’import précédent a changé. Vérifie le dossier avant de réessayer.');
        }
        if (!await abortMultipart(env.FILES, conflict)) {
          await finishUpload(env.FILES, conflict.id);
          return bad('L’import précédent vient de terminer. Le fichier est disponible dans ce dossier.');
        }
      } else {
        ensureUploadName(conflict);
      }
      entry.size = body.size;
      entry.mime = typeof body.mime === 'string' ? body.mime.slice(0, 120) : '';
      if (entry.size > SINGLE_UPLOAD_BYTES) {
        upload = await env.FILES.createMultipartUpload(objectKey(entry.id));
        entry.uploadId = upload.uploadId;
        seconds = MULTIPART_SECONDS;
      }
      entry.pendingUntil = Date.now() + seconds * 1000;
    }
    try {
      await change(env.FILES, (entries) => {
        folderAt(parent, indexEntries(entries));
        if (action === 'prepare') ensureUploadName(occupiedName(entries, parent, name));
        else ensureUnique(entries, parent, name);
        entries.push(entry);
      });
    } catch (error) {
      if (upload) await upload.abort().catch(() => {});
      throw error;
    }
    if (action === 'mkdir') return { id: entry.id };
    return {
      id: entry.id,
      upload: await grant(origin, env.DRIVE_LINK_SECRET, entry.id, upload ? 'multipart' : 'upload', seconds),
      ...(upload && { partBytes: PART_BYTES }),
    };
  }
  if (action === 'finish' && ID.test(id)) return finishUpload(env.FILES, id);
  if (action === 'copy') return change(env.FILES, (entries) => {
    const index = indexEntries(entries);
    const original = index.get(id);
    if (!original || !visible(original, index)) return bad('Élément introuvable.');
    folderAt(parent, index);
    if (parent === id || ancestors(parent, index).some((item) => item.id === id)) return bad('Impossible de copier un dossier dans lui-même.');
    const occupied = new Set(entries.filter((entry) => entry.parent === parent && !entry.trashedAt).map(({ name }) => name.toLocaleLowerCase('fr')));
    const extensionAt = original.kind === 'file' ? original.name.lastIndexOf('.') : -1;
    const stem = extensionAt > 0 ? original.name.slice(0, extensionAt) : original.name;
    const extension = extensionAt > 0 ? original.name.slice(extensionAt) : '';
    let name = original.name;
    for (let count = 1; occupied.has(name.toLocaleLowerCase('fr')); count++) {
      const suffix = count === 1 ? ' (copie)' : ' (copie ' + count + ')';
      name = stem.slice(0, 200 - suffix.length - extension.length) + suffix + extension;
    }
    const rootCopy = { ...original, ...newEntry(parent, name, original.kind) };
    if (original.kind === 'file') rootCopy.objectId = original.objectId ?? original.id;
    const originals = [...entries];
    entries.push(rootCopy);
    const queue = [{ original, copy: rootCopy }];
    for (const pair of queue) {
      for (const child of originals) {
        if (child.parent !== pair.original.id || child.trashedAt || child.pendingUntil) continue;
        const clone = { ...child, ...newEntry(pair.copy.id, child.name, child.kind) };
        if (child.kind === 'file') clone.objectId = child.objectId ?? child.id;
        entries.push(clone);
        if (child.kind === 'folder') queue.push({ original: child, copy: clone });
      }
    }
    return { id: rootCopy.id };
  });
  if (!['rename', 'move', 'trash', 'restore'].includes(action)) return bad('Action inconnue.');
  return change(env.FILES, (entries) => {
    const index = indexEntries(entries);
    const entry = index.get(id);
    if (!entry || entry.pendingUntil || (action === 'restore' ? !entry.trashedAt : !visible(entry, index))) return bad('Élément introuvable.');
    if (action === 'trash') entry.trashedAt = stamp();
    if (action === 'restore') {
      const original = index.get(entry.parent);
      if (entry.parent !== ROOT && (!original || !visible(original, index))) entry.parent = ROOT;
      ensureUnique(entries, entry.parent, entry.name, id);
      delete entry.trashedAt;
    }
    if (action === 'rename') {
      const name = clean(body.name);
      ensureUnique(entries, entry.parent, name, id);
      entry.name = name;
    }
    if (action === 'move') {
      folderAt(parent, index);
      if (parent === id || ancestors(parent, index).some((item) => item.id === id)) return bad('Impossible de déplacer un dossier dans lui-même.');
      ensureUnique(entries, parent, entry.name, id);
      entry.parent = parent;
    }
    entry.updatedAt = stamp();
    return { id };
  });
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!env.DRIVE_SECRET || !env.DRIVE_LINK_SECRET || !env.FILES) return json({ error: 'Le stockage doit être configuré.' }, 503);
    if (url.pathname.startsWith('/transfer/')) {
      try { return await transfer(request, env, url); }
      catch (error) {
        return error instanceof DriveError ? transferError(error.message, 409) : transferError('Le transfert est indisponible. Réessaie.', 503);
      }
    }
    if (url.pathname !== '/drive') {
      if (!env.ASSETS || !['GET', 'HEAD'].includes(request.method)) return json({ error: 'Route introuvable.' }, 404);
      const asset = await env.ASSETS.fetch(request);
      const headers = new Headers(asset.headers);
      headers.set('Access-Control-Allow-Origin', '*');
      headers.set('Referrer-Policy', 'no-referrer');
      headers.set('X-Content-Type-Options', 'nosniff');
      headers.set('Content-Security-Policy', "default-src 'none'; script-src " + url.origin + "; style-src 'unsafe-inline' " + url.origin +
        "; img-src " + url.origin + " data: blob:; connect-src " + url.origin + "; frame-ancestors " + env.DRIVE_FRAME_ORIGIN + "; base-uri 'none'");
      return new Response(asset.body, { status: asset.status, headers });
    }
    if (request.method === 'OPTIONS') return json({});
    if (request.method !== 'POST') return json({ error: 'Route introuvable.' }, 404);
    const authorization = request.headers.get('Authorization') ?? '';
    const expected = encoder.encode('Bearer ' + env.DRIVE_SECRET);
    const provided = encoder.encode(authorization);
    const server = provided.byteLength === expected.byteLength && crypto.subtle.timingSafeEqual(provided, expected);
    if (!server && (!authorization.startsWith('Bearer ') || !await validSession(env.DRIVE_LINK_SECRET, authorization.slice(7)))) {
      return json({ error: 'Accès expiré. Rouvre le Drive depuis Twenty.' }, 401);
    }
    try {
      const body = await request.json();
      if (body.action === 'session') {
        if (!server) return json({ error: 'Accès refusé.' }, 403);
        return json({ browser: url.origin + '/#session=' + await makeSession(env.DRIVE_LINK_SECRET) });
      }
      return json(await operate(body, env, url.origin));
    } catch (error) {
      if (error instanceof PendingUploadError) {
        return json({ error: error.message, pendingUpload: error.id }, 409);
      }
      if (error instanceof DriveError) {
        return json({ error: error.message }, 400);
      }
      return json({ error: 'Fichiers est momentanément indisponible.' }, 503);
    }
  },
};
