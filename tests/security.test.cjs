const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { createServer } = require('node:net');
const { setTimeout: delay } = require('node:timers/promises');
const { test } = require('node:test');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

async function availablePort() {
  const listener = createServer().listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  listener.close();
  await once(listener, 'close');
  return port;
}

async function startApp(t) {
  const uri = new URL(process.env.SECURITY_TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017');
  assert.equal(uri.protocol, 'mongodb:');
  assert.ok(['127.0.0.1', 'localhost'].includes(uri.hostname), 'Use a local MongoDB replica set');
  assert.equal(uri.username, '');
  assert.equal(uri.password, '');
  uri.pathname = '/par_security_' + randomUUID().replaceAll('-', '');
  const db = await mongoose.createConnection(uri.href, { serverSelectionTimeoutMS: 5000 }).asPromise();
  t.after(async () => {
    await db.dropDatabase();
    await db.close();
  });

  const port = await availablePort();
  const base = 'http://127.0.0.1:' + port;
  const server = spawn(process.execPath, [
    require.resolve('next/dist/bin/next'), 'start', '--hostname', '127.0.0.1', '--port', String(port),
  ], {
    windowsHide: true,
    env: { ...process.env, VERCEL: '', MONGODB_URI: uri.href },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const exited = once(server, 'exit');
  let output = '';
  for (const stream of [server.stdout, server.stderr]) {
    stream.on('data', (chunk) => { output = (output + chunk).slice(-6000); });
  }
  t.after(async () => {
    server.kill();
    await exited;
    if (output.includes('Error')) t.diagnostic(output);
  });

  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (server.exitCode !== null) assert.fail(output);
    const response = await fetch(base + '/login').catch(() => null);
    if (response?.ok) {
      await response.text();
      return { db, base };
    }
    await delay(250);
  }
  assert.fail('App did not start: ' + output);
}

test('authorization, sessions and request validation', { timeout: 90_000 }, async (t) => {
  const { db, base } = await startApp(t);
  const request = (path, { method = 'GET', body, session, origin = base, type = 'application/json' } = {}) => {
    const headers = {};
    if (session) headers.cookie = session;
    if (method !== 'GET') {
      headers.origin = origin;
      headers['content-type'] = type;
    }
    return fetch(base + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual',
    });
  };
  const cookie = (response) => {
    const value = response.headers.getSetCookie().find((item) => item.startsWith('__Host-par-session='));
    assert.ok(value);
    assert.match(value, /Path=\//i);
    assert.match(value, /HttpOnly/i);
    assert.match(value, /SameSite=Lax/i);
    assert.match(value, /Secure/i);
    return value.split(';')[0];
  };
  const owner = { username: 'owner-fixture', password: 'owner test password' };
  const guest = { username: 'guest-fixture', password: 'guest test password' };
  const auth = (action, body, session) => request('/api/auth/' + action, { method: 'POST', body, session });
  let ownerSession;
  let guestSession;

  await t.test('server blocks private content and emits a fresh CSP nonce', async () => {
    const root = await request('/');
    assert.ok([303, 307].includes(root.status), `Unexpected redirect status: ${root.status}`);
    assert.equal(root.headers.get('location'), '/login');
    assert.equal((await request('/api/sections')).status, 401);

    const page = await request('/login');
    const policy = page.headers.get('content-security-policy');
    const nonce = policy.match(/'nonce-([A-Za-z0-9+/=]+)'/)[1];
    assert.match(policy, /frame-ancestors 'none'/);
    assert.doesNotMatch(policy.split(';').find((rule) => rule.trim().startsWith('script-src')), /unsafe-inline/);
    const scripts = [...(await page.text()).matchAll(/<script\b[^>]*>/g)];
    assert.ok(scripts.length > 0);
    for (const [script] of scripts) assert.ok(script.includes('nonce="' + nonce + '"'), script);
    const otherPage = await request('/register');
    assert.doesNotMatch(otherPage.headers.get('content-security-policy'), new RegExp(nonce.replace(/[+]/g, '\\+')));
  });

  await t.test('registration creates server-side sessions and unique accounts', async () => {
    const [first, second] = await Promise.all([auth('register', owner), auth('register', guest)]);
    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    assert.deepEqual(await first.json(), { username: owner.username });
    ownerSession = cookie(first);
    guestSession = cookie(second);
    assert.match(first.headers.get('cache-control'), /no-store/);
    const token = ownerSession.split('=')[1];
    const sessionId = createHash('sha256').update(token).digest('hex');
    assert.ok(await db.collection('sessions').findOne({ _id: sessionId }));
    assert.equal(await db.collection('sessions').findOne({ _id: token }), null);
    const user = await db.collection('users').findOne({ username: owner.username });
    assert.match(user.password, /^scrypt\$/);

    const [duplicate, invalid] = await Promise.all([
      auth('register', owner),
      auth('register', { username: 1, password: owner.password }),
    ]);
    assert.equal(duplicate.status, 409);
    assert.equal(invalid.status, 400);
    assert.equal((await request('/', { session: ownerSession })).status, 200);
  });

  await t.test('writes require a same-origin JSON request', async () => {
    assert.equal((await request('/api/auth/login', {
      method: 'POST', body: owner, origin: 'https://other.example',
    })).status, 403);
    assert.equal((await request('/api/auth/login', {
      method: 'POST', body: owner, type: 'text/plain',
    })).status, 415);
    assert.equal((await request('/api/auth/login')).status, 405);
  });

  await t.test('activity and section changes are isolated by owner', async () => {
    const create = (name, session = ownerSession) => request('/api/sections', {
      method: 'POST', body: { name, activities: [{ name: 'Walk' }, { name: 'Read' }] }, session,
    });
    const first = await create('Weekend');
    assert.equal(first.status, 201);
    const section = await first.json();
    const [walk, read] = section.activities;
    const second = await create('Evenings');
    assert.equal(second.status, 201);
    const otherSection = await second.json();
    const path = '/api/sections/' + section._id;
    const guestList = await request('/api/sections', { session: guestSession });
    assert.deepEqual(await guestList.json(), []);

    const changes = [
      ['PUT', path, { name: 'Other name' }],
      ['DELETE', path],
      ['POST', path + '/activities', { name: 'New activity' }],
      ['PUT', path + '/activities/' + walk._id, { name: 'Other activity' }],
      ['DELETE', path + '/activities/' + walk._id],
      ['PUT', path + '/activities/order', { orderedActivities: [read._id, walk._id] }],
      ['PUT', path + '/activities/bulkUpdate', { activities: [{ name: 'Other activity' }] }],
    ];
    for (const [method, route, body] of changes) {
      assert.equal((await request(route, { method, body, session: guestSession })).status, 404, route);
    }
    const ownerList = await request('/api/sections', { session: ownerSession });
    assert.deepEqual(await ownerList.json(), [section, otherSection]);
    assert.ok(!('user' in section));

    const reorder = (orderedActivities) => request(path + '/activities/order', {
      method: 'PUT', session: ownerSession, body: { orderedActivities },
    });
    assert.equal((await reorder([walk._id])).status, 409);
    assert.equal((await reorder([walk._id, walk._id])).status, 400);
    const reversed = await reorder([read._id, walk._id]);
    assert.equal(reversed.status, 200);
    assert.deepEqual((await reversed.json()).activities, [read, walk]);

    const reorderedSections = await request('/api/sections/order', {
      method: 'PUT', session: ownerSession, body: { orderedSections: [otherSection._id, section._id] },
    });
    assert.equal(reorderedSections.status, 200);
    assert.deepEqual((await reorderedSections.json()).sections.map(({ _id }) => _id), [otherSection._id, section._id]);

    const bulk = await request(path + '/activities/bulkUpdate', {
      method: 'PUT', session: ownerSession, body: { activities: [{ name: 'Read' }, { name: 'Cook' }] },
    });
    assert.equal(bulk.status, 200);
    assert.deepEqual((await bulk.json()).activities[0], read);

    const add = await request(path + '/activities', { method: 'POST', session: ownerSession, body: { name: 'Bike' } });
    assert.equal(add.status, 201);
    const bike = (await add.json()).activities.at(-1);
    const rename = await request(path + '/activities/' + bike._id, {
      method: 'PUT', session: ownerSession, body: { name: 'Cycle' },
    });
    assert.equal(rename.status, 200);
    assert.equal((await rename.json()).activities.at(-1).name, 'Cycle');
    assert.equal((await request(path, { method: 'DELETE', session: ownerSession })).status, 204);
    assert.equal((await request('/api/sections/not-an-id', {
      method: 'DELETE', session: ownerSession,
    })).status, 400);
  });

  await t.test('login rotates sessions, keeps legacy accounts and enforces expiry and logout', async () => {
    const password = 'legacy fixture password';
    await db.collection('users').insertOne({ username: 'legacy-fixture', password: await bcrypt.hash(password, 8) });
    const legacy = await auth('login', { username: 'legacy-fixture', password });
    assert.equal(legacy.status, 200);
    const migrated = await db.collection('users').findOne({ username: 'legacy-fixture' });
    assert.match(migrated.password, /^scrypt\$/);

    const incorrect = { username: owner.username, password: 'different password' };
    const [wrong, unknown] = await Promise.all([
      auth('login', incorrect), auth('login', { ...incorrect, username: 'unknown-fixture' }),
    ]);
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.deepEqual(await wrong.json(), await unknown.json());

    const login = await auth('login', owner, ownerSession);
    assert.equal(login.status, 200);
    const fresh = cookie(login);
    assert.notEqual(fresh, ownerSession);
    assert.equal((await request('/api/sections', { session: ownerSession })).status, 401);
    const logout = await auth('logout', undefined, fresh);
    assert.equal(logout.status, 204);
    assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
    assert.equal((await request('/api/sections', { session: fresh })).status, 401);

    const guestHash = createHash('sha256').update(guestSession.split('=')[1]).digest('hex');
    await db.collection('sessions').updateOne({ _id: guestHash }, { $set: { expiresAt: new Date(0) } });
    assert.equal((await request('/api/sections', { session: guestSession })).status, 401);
  });

  await t.test('changing a password revokes all old sessions', async () => {
    const account = { username: 'change-fixture', password: 'original fixture password' };
    const first = cookie(await auth('register', account));
    const second = cookie(await auth('login', account));
    const newPassword = 'replacement fixture password';
    const denied = await auth('password', { currentPassword: 'wrong password', newPassword }, first);
    assert.equal(denied.status, 422);
    const changed = await auth('password', { currentPassword: account.password, newPassword }, first);
    assert.equal(changed.status, 204);
    for (const session of [first, second]) {
      assert.equal((await request('/api/sections', { session })).status, 401);
    }
    assert.equal((await request('/api/sections', { session: cookie(changed) })).status, 200);
    assert.equal((await auth('login', account)).status, 401);
    assert.equal((await auth('login', { ...account, password: newPassword })).status, 200);
  });

  await t.test('attempt limit applies across requests', async () => {
    const attempts = db.collection('authattempts');
    const window = Math.floor(Date.now() / 60_000);
    const ip = createHash('sha256').update('127.0.0.1').digest('hex');
    for (const slot of [window, window + 1]) {
      await attempts.updateOne({ _id: 'login:' + slot + ':' + ip }, {
        $set: { count: 20, expiresAt: new Date((slot + 1) * 60_000) },
      }, { upsert: true });
    }
    const blocked = await auth('login', owner);
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  });
});
