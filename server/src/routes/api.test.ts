/**
 * API integration tests: real Express app + local Postgres.
 * Run with `npm test` (needs DATABASE_URL and SUPABASE_JWT_SECRET in server/.env; skipped otherwise).
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

const canRun = !!process.env.DATABASE_URL && !!process.env.SUPABASE_JWT_SECRET;

describe('API', { skip: !canRun && 'DATABASE_URL / SUPABASE_JWT_SECRET not set' }, () => {
  let server: Server;
  let base = '';
  let prisma: typeof import('../lib/prisma.js').prisma;
  const tokens: Record<string, string> = {};
  const ids = { owner: randomUUID(), member: randomUUID(), outsider: randomUUID() };
  let bandId = '';
  let songId = '';

  const call = async (path: string, opts: { method?: string; body?: unknown; as?: keyof typeof ids | null } = {}) => {
    const headers: Record<string, string> = {};
    if (opts.as !== null) headers.Authorization = `Bearer ${tokens[opts.as ?? 'owner']}`;
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${base}/api${path}`, {
      method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };

  before(async () => {
    process.env.NODE_ENV = 'test';
    const { createApp } = await import('../app.js');
    const { signDevToken } = await import('../lib/jwt.js');
    ({ prisma } = await import('../lib/prisma.js'));
    for (const [key, id] of Object.entries(ids)) {
      const user = { id, email: `${key}-${id.slice(0, 8)}@test.local`, displayName: key };
      await prisma.user.create({ data: user });
      tokens[key] = await signDevToken(user);
    }
    const band = await prisma.band.create({
      data: {
        name: 'Test Band',
        inviteCode: `T${id6()}`,
        members: {
          create: [
            { userId: ids.owner, instrument: 'GUITAR', role: 'OWNER' },
            { userId: ids.member, instrument: 'BASS' },
          ],
        },
      },
    });
    bandId = band.id;
    const song = await prisma.song.create({
      data: { bandId, title: 'Test Song', bpm: 100, barCount: 16, durationSec: 38, sections: { create: [{ name: 'Verse', startBar: 1, endBar: 16 }] } },
    });
    songId = song.id;
    server = createApp().listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  after(async () => {
    server?.close();
    await prisma.band.deleteMany({ where: { id: bandId } });
    await prisma.user.deleteMany({ where: { id: { in: Object.values(ids) } } });
    await prisma.$disconnect();
  });

  test('requires a bearer token', async () => {
    const r = await call('/me', { as: null });
    assert.equal(r.status, 401);
  });

  test('rejects a tampered token', async () => {
    const res = await fetch(`${base}/api/me`, { headers: { Authorization: `Bearer ${tokens.owner}x` } });
    assert.equal(res.status, 401);
  });

  test('returns the caller and their bands', async () => {
    const r = await call('/me');
    assert.equal(r.status, 200);
    assert.equal(r.body.user.id, ids.owner);
    assert.ok(r.body.bands.some((b: { id: string }) => b.id === bandId));
  });

  test('blocks non-members from band and song data', async () => {
    assert.equal((await call(`/bands/${bandId}`, { as: 'outsider' })).status, 403);
    assert.equal((await call(`/songs/${songId}`, { as: 'outsider' })).status, 403);
    assert.equal((await call(`/songs/${songId}/traces?scope=shared`, { as: 'outsider' })).status, 403);
  });

  test('404 for a missing song', async () => {
    assert.equal((await call('/songs/does-not-exist')).status, 404);
  });

  test('validates request bodies (400 with field details)', async () => {
    const r = await call(`/songs/${songId}/traces`, { body: { bar: 'x' } });
    assert.equal(r.status, 400);
    assert.ok(r.body.details.some((d: { path: string }) => d.path === 'bar'));
    assert.equal((await call(`/songs/${songId}/traces`, { body: { bar: 99, beat: 1 } })).status, 400);
  });

  test('private traces are only visible to their owner', async () => {
    const created = await call(`/songs/${songId}/traces`, { body: { bar: 4, beat: 2 } });
    assert.equal(created.status, 201);
    assert.equal(created.body.isShared, false);
    const id = created.body.id;

    const shared = await call(`/songs/${songId}/traces?scope=shared`, { as: 'member' });
    assert.ok(!shared.body.some((t: { id: string }) => t.id === id), 'private trace leaked into shared list');
    assert.equal((await call(`/songs/${songId}/traces/${id}`, { method: 'PATCH', body: { note: 'hi' }, as: 'member' })).status, 404);
    assert.equal((await call(`/songs/${songId}/traces/${id}`, { method: 'DELETE', as: 'member' })).status, 404);

    assert.equal((await call(`/songs/${songId}/traces/${id}/share`, { method: 'POST' })).status, 200);
    const after = await call(`/songs/${songId}/traces?scope=shared`, { as: 'member' });
    assert.ok(after.body.some((t: { id: string }) => t.id === id), 'shared trace missing for bandmate');

    assert.equal((await call(`/songs/${songId}/traces/${id}`, { method: 'DELETE' })).status, 204);
  });

  test('moving a trace respects the time signature and preserves the note', async () => {
    const { body: trace } = await call(`/songs/${songId}/traces`, { body: { bar: 4, beat: 1, note: 'Wait for the kick' } });
    const path = `/songs/${songId}/traces/${trace.id}`;
    assert.equal((await call(path, { method: 'PATCH', body: { bar: 8, beat: 5 } })).status, 400);
    const { body: mine } = await call(`/songs/${songId}/traces?scope=mine`);
    const original = mine.find((item: { id: string }) => item.id === trace.id);
    assert.deepEqual([original.bar, original.beat], [4, 1]);

    const moved = await call(path, { method: 'PATCH', body: { bar: 8, beat: 3 } });
    assert.equal(moved.status, 200);
    assert.deepEqual([moved.body.bar, moved.body.beat, moved.body.note], [8, 3, 'Wait for the kick']);
  });

  test('only the owner can rename the band', async () => {
    assert.equal((await call(`/bands/${bandId}`, { method: 'PATCH', body: { name: 'Nope' }, as: 'member' })).status, 403);
    assert.equal((await call(`/bands/${bandId}`, { method: 'PATCH', body: { name: 'Renamed' } })).status, 200);
  });

  test('loop queue: add, validate range, reorder', async () => {
    const a = await call(`/songs/${songId}/queue/items`, { body: { startBar: 1, endBar: 4 } });
    const b = await call(`/songs/${songId}/queue/items`, { body: { startBar: 5, endBar: 8, tempoPercent: 75, repetitions: 2 } });
    assert.equal(a.status, 201);
    assert.equal(b.status, 201);
    assert.equal((await call(`/songs/${songId}/queue/items`, { body: { startBar: 8, endBar: 2 } })).status, 400);
    assert.equal((await call(`/songs/${songId}/queue/items/reorder`, { method: 'PUT', body: { ids: [a.body.id] } })).status, 400);
    const r = await call(`/songs/${songId}/queue/items/reorder`, { method: 'PUT', body: { ids: [b.body.id, a.body.id] } });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.items.map((i: { id: string }) => i.id), [b.body.id, a.body.id]);
  });

  test('unknown routes return 404 JSON', async () => {
    const r = await call('/definitely-not-a-route');
    assert.equal(r.status, 404);
    assert.ok(r.body.error);
  });
});

function id6() {
  return Math.random().toString(36).slice(2, 7).toUpperCase();
}
