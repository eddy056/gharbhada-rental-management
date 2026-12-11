import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod;
let app;
let token;
let fetchMock;
let goldMode;
let fxMode;
let goldPerTola;
let eurNpr;

const auth = () => ({ Authorization: `Bearer ${token}` });
const jsonRes = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

const goldRows = () => [
  {
    id: 1,
    todayDate: '2026-12-06T04:41:38.793+00:00',
    yestardayDate: '2026-12-04T04:53:34.535+00:00',
    rateType: 'छापावाल सुन (१ तोला)',
    todayBaseRatePerGram: goldPerTola,
    yestardayBaseRatePerGram: 251000,
  },
];

const fxBody = () => ({
  result: 'success',
  time_last_update_utc: 'Mon, 07 Dec 2026 00:02:31 +0000',
  rates: { NPR: eurNpr },
});

beforeAll(async () => {
  process.env.JWT_SECRET = 'rates-test-secret';
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const { default: appModule } = await import('../src/app.js');
  app = appModule;
  const { default: User } = await import('../src/models/User.js');
  const { signToken } = await import('../src/middleware/auth.js');
  const user = await User.create({ name: 'Rates Admin', email: 'rates@test.local', password: 'secret123' });
  token = signToken(user);
}, 180000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  const { resetRatesCache } = await import('../src/services/ratesService.js');
  const { default: RateSnapshot } = await import('../src/models/RateSnapshot.js');
  resetRatesCache();
  await RateSnapshot.deleteMany({});

  goldMode = 'ok';
  fxMode = 'ok';
  goldPerTola = 257200;
  eurNpr = 160.961291;

  fetchMock = vi.fn(async (url) => {
    const target = String(url);
    if (target.includes('fenegosida')) {
      if (goldMode === 'throw') throw new Error('gold network down');
      if (goldMode === 'fail') return jsonRes({ message: 'unavailable' }, 503);
      return jsonRes(goldRows());
    }
    if (target.includes('open.er-api.com')) {
      if (fxMode === 'throw') throw new Error('fx network down');
      if (fxMode === 'fail') return jsonRes({ result: 'error' }, 500);
      return jsonRes(fxBody());
    }
    throw new Error(`unexpected fetch: ${target}`);
  });
  vi.stubGlobal('fetch', fetchMock);

  // Only Date is faked so cache TTLs can be advanced without touching real timers.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-07T10:00:00.000Z'));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const advance = (ms) => vi.setSystemTime(new Date(Date.now() + ms));

describe('GET /api/rates/today caching', () => {
  it('fetches both sources once on a cold cache', async () => {
    const res = await request(app).get('/api/rates/today').set(auth());

    expect(res.status).toBe(200);
    expect(res.body.gold.perTola).toBe(257200);
    expect(res.body.gold.change).toBe(6200);
    expect(res.body.fx.eurNpr).toBeCloseTo(160.961291, 5);
    expect(res.body.fx.pair).toBe('EUR/NPR');
    expect(res.body.sources.gold).toContain('Gold');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('serves repeat calls from cache without touching the sources', async () => {
    await request(app).get('/api/rates/today').set(auth());
    const second = await request(app).get('/api/rates/today').set(auth());

    expect(second.status).toBe(200);
    expect(second.body.gold.perTola).toBe(257200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('refreshes gold after 30 minutes but keeps EUR cached for a full hour', async () => {
    await request(app).get('/api/rates/today').set(auth());
    expect(fetchMock).toHaveBeenCalledTimes(2);

    goldPerTola = 258000;
    advance(31 * 60 * 1000);
    const afterGoldTtl = await request(app).get('/api/rates/today').set(auth());

    expect(afterGoldTtl.body.gold.perTola).toBe(258000);
    expect(fetchMock).toHaveBeenCalledTimes(3); // gold only

    eurNpr = 161.5;
    advance(29.5 * 60 * 1000); // 60.5 min since first load: EUR expired, gold (31 min ago) still fresh
    const afterFxTtl = await request(app).get('/api/rates/today').set(auth());

    expect(afterFxTtl.body.fx.eurNpr).toBeCloseTo(161.5, 5);
    expect(fetchMock).toHaveBeenCalledTimes(4); // EUR refetched, gold already fresh again
  });

  it('records daily snapshots that feed GET /api/rates/history', async () => {
    await request(app).get('/api/rates/today').set(auth());
    const history = await request(app).get('/api/rates/history?days=30').set(auth());

    expect(history.status).toBe(200);
    expect(history.body.days).toBe(30);
    const points = history.body.points;
    expect(points.length).toBeGreaterThanOrEqual(2);
    expect(points.find((p) => p.date === '2026-12-06')).toMatchObject({ date: '2026-12-06', gold: 257200 });
    expect(points.find((p) => p.date === '2026-12-04')?.gold).toBe(251000);
    expect(points.find((p) => p.date === '2026-12-07')?.eurNpr).toBeCloseTo(160.961291, 5);
  });
});

describe('GET /api/rates/today source-failure fallback', () => {
  it('still returns 200 with null rates when both sources fail on a cold cache', async () => {
    goldMode = 'fail';
    fxMode = 'fail';
    const res = await request(app).get('/api/rates/today').set(auth());

    expect(res.status).toBe(200);
    expect(res.body.gold).toBeNull();
    expect(res.body.fx).toBeNull();
    expect(res.body.sources).toBeTruthy();
  });

  it('serves the last cached rates when sources fail after expiry', async () => {
    await request(app).get('/api/rates/today').set(auth());

    goldMode = 'throw';
    fxMode = 'throw';
    advance(61 * 60 * 1000);
    const res = await request(app).get('/api/rates/today').set(auth());

    expect(res.status).toBe(200);
    expect(res.body.gold.perTola).toBe(257200);
    expect(res.body.fx.eurNpr).toBeCloseTo(160.961291, 5);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('keeps EUR available when the gold source throws', async () => {
    goldMode = 'throw';
    const res = await request(app).get('/api/rates/today').set(auth());

    expect(res.status).toBe(200);
    expect(res.body.gold).toBeNull();
    expect(res.body.fx.eurNpr).toBeCloseTo(160.961291, 5);
  });

  it('clamps the history window and rejects unauthenticated calls', async () => {
    const wide = await request(app).get('/api/rates/history?days=9999').set(auth());
    expect(wide.body.days).toBe(120);

    const invalid = await request(app).get('/api/rates/history?days=abc').set(auth());
    expect(invalid.body.days).toBe(30);

    const unauthenticated = await request(app).get('/api/rates/today');
    expect(unauthenticated.status).toBe(401);
  });
});
