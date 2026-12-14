import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { getBsMonthLength } from '../../shared/bsDateEngine.js';

let mongod;
let app;
let token;
let propertyId;
let roomId;
let room2Id;
let tenantId;
let tenant2Id;
let current;
let shiftPeriod;

const auth = () => ({ Authorization: `Bearer ${token}` });

async function registerTenant(overrides = {}) {
  return request(app)
    .post('/api/tenants')
    .set(auth())
    .send({
      name: 'Anish Thapa',
      phone: '9841112201',
      property: propertyId,
      room: roomId,
      originalRent: 15000,
      waterEnabled: true,
      waterCharge: 200,
      dueDay: 5,
      leaseStartBs: shiftPeriod(current, -2) + '-01',
      ...overrides,
    });
}

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-secret-key';
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  ({ default: app } = await import('../src/app.js'));
  const helpers = await import('../src/utils/bsHelpers.js');
  // Bills are only issued for fully ended BS months.
  current = helpers.shiftPeriod(helpers.currentPeriod(), -1);
  shiftPeriod = helpers.shiftPeriod;
  const Settings = (await import('../src/models/Settings.js')).default;
  await Settings.getSingleton();

  const reg = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test Admin', email: 'admin@test.local', password: 'secret123' });
  token = reg.body.token;
  expect(token).toBeTruthy();
}, 180000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('bootstrap and property setup', () => {
  it('reports health with a BS date', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.bsDate.year).toBeGreaterThan(2079);
  });

  it('creates a property and a vacant room', async () => {
    const prop = await request(app).post('/api/properties').set(auth()).send({
      name: 'Test Apartments',
      address: 'Baluwatar',
      city: 'Kathmandu',
    });
    expect(prop.status).toBe(201);
    propertyId = prop.body._id;

    const room = await request(app).post('/api/rooms').set(auth()).send({
      property: propertyId,
      roomNumber: '101',
      rentAmount: 15000,
    });
    expect(room.status).toBe(201);
    roomId = room.body._id;

    const room2 = await request(app).post('/api/rooms').set(auth()).send({
      property: propertyId,
      roomNumber: '102',
      rentAmount: 15000,
    });
    room2Id = room2.body._id;

    const duplicate = await request(app).post('/api/rooms').set(auth()).send({
      property: propertyId,
      roomNumber: '101',
      rentAmount: 15000,
    });
    expect(duplicate.status).toBe(409);
  });
});

describe('tenant registration preview + atomic creation', () => {
  it('previews historical months without writing anything', async () => {
    const res = await registerTenantPreview();
    expect(res.status).toBe(200);
    expect(res.body.preview.count).toBe(3);
    expect(res.body.preview.totals.rent).toBe(45000);
    expect(res.body.preview.totals.water).toBe(600);
    expect(res.body.preview.currentRent).toBe(15000);
    expect(res.body.warnings.roomConflict).toBe(false);

    const tenants = await request(app).get('/api/tenants').set(auth());
    expect(tenants.body.length).toBe(0);
  });

  it('creates tenant, marks room occupied and generates historical bills', async () => {
    const res = await registerTenant();
    expect(res.status).toBe(201);
    tenantId = res.body.tenant._id;
    expect(res.body.summary.tenantCode).toBe('TNT-0001');
    expect(res.body.summary.monthsGenerated).toBe(3);
    expect(res.body.summary.totalDue).toBe(45600);

    const rooms = await request(app).get('/api/rooms').set(auth());
    expect(rooms.body.find((r) => r._id === roomId).status).toBe('occupied');

    const ledger = await request(app).get(`/api/ledger?period=${shiftPeriod(current, -2)}`).set(auth());
    expect(ledger.body.ledgers.length).toBe(1);
    expect(ledger.body.ledgers[0].rent).toBe(15000);
    expect(ledger.body.ledgers[0].water).toBe(200);
    expect(ledger.body.ledgers[0].status).toBe('overdue');
  });

  it('prevents a second active tenant with the same phone', async () => {
    const res = await registerTenant({ room: room2Id, name: 'Duplicate Phone' });
    expect(res.status).toBe(409);
  });
});

describe('monthly generation and duplicate prevention', () => {
  it('rejects billing the running month and never duplicates ended months', async () => {
    const running = shiftPeriod(current, 1);
    const blocked = await request(app).post('/api/ledger/generate').set(auth()).send({ period: running });
    expect(blocked.status).toBe(400);

    const ended = await request(app).post('/api/ledger/generate').set(auth()).send({ period: current });
    expect(ended.status).toBe(200);
    expect(ended.body.generated).toBe(0);
    expect(ended.body.skipped).toBeGreaterThanOrEqual(1);
  });
});

describe('payments, auto allocation and corrections', () => {
  let paymentId;
  let oldestPeriod;

  it('previews oldest-first allocation', async () => {
    oldestPeriod = shiftPeriod(current, -2);
    const preview = await request(app)
      .get(`/api/payments/preview?tenantId=${tenantId}&amount=30400&mode=auto`)
      .set(auth());
    expect(preview.status).toBe(200);
    expect(preview.body.allocations.length).toBe(2);
    expect(preview.body.allocations[0].period).toBe(oldestPeriod);
    expect(preview.body.unallocated).toBe(0);
  });

  it('records the payment and recalculates ledgers', async () => {
    const res = await request(app).post('/api/payments').set(auth()).send({
      tenantId,
      amount: 30400,
      mode: 'auto',
      method: 'cash',
      paidOnBs: current + '-05',
      idempotencyKey: 'test-key-1',
    });
    expect(res.status).toBe(201);
    paymentId = res.body.payment._id;
    expect(res.body.allocations.length).toBe(2);

    const ledger = await request(app).get(`/api/ledger?period=${oldestPeriod}`).set(auth());
    expect(ledger.body.ledgers[0].status).toBe('paid');

    const dup = await request(app).post('/api/payments').set(auth()).send({
      tenantId,
      amount: 15200,
      mode: 'auto',
      paidOnBs: current + '-05',
      idempotencyKey: 'test-key-1',
    });
    expect(dup.status).toBe(200);
    expect(dup.body.duplicate).toBe(true);
  });

  it('voids a payment and restores the outstanding balance', async () => {
    const res = await request(app)
      .post(`/api/payments/${paymentId}/void`)
      .set(auth())
      .send({ reason: 'Wrong amount entered' });
    expect(res.status).toBe(200);
    expect(res.body.payment.voided).toBe(true);

    const ledger = await request(app).get(`/api/ledger?period=${oldestPeriod}`).set(auth());
    expect(ledger.body.ledgers[0].status).toBe('overdue');
    expect(ledger.body.ledgers[0].amountPaid).toBe(0);
  });
});

describe('2-year compounding increment through registration', () => {
  it('applies a completed 10% increment to current rent', async () => {
    const leaseStart = shiftPeriod(current, -24) + '-01';
    const preview = await request(app)
      .post('/api/tenants/preview')
      .set(auth())
      .send({
        name: 'Hari KC',
        phone: '9851556605',
        property: propertyId,
        room: room2Id,
        originalRent: 15000,
        waterEnabled: true,
        waterCharge: 200,
        dueDay: 5,
        leaseStartBs: leaseStart,
      });
    expect(preview.status).toBe(200);
    expect(preview.body.preview.currentRent).toBe(16500);
    expect(preview.body.preview.completedIncrements).toBe(1);
    expect(preview.body.preview.nextIncrement.effectiveBs).toBe(shiftPeriod(current, 24) + '-01');

    const res = await registerTenant({
      name: 'Hari KC',
      phone: '9851556605',
      room: room2Id,
      leaseStartBs: leaseStart,
    });
    expect(res.status).toBe(201);
    tenant2Id = res.body.tenant._id;
    expect(res.body.summary.incrementsApplied).toBe(1);

    const detail = await request(app).get(`/api/tenants/${tenant2Id}`).set(auth());
    expect(detail.body.history.length).toBe(1);
    expect(detail.body.monthlyRent).toBe(16500);
    expect(detail.body.nextIncrement.effectiveBs).toBe(shiftPeriod(current, 24) + '-01');
  });

  it('keeps bills for later months at the incremented rent and water separate', async () => {
    await request(app).post('/api/ledger/generate').set(auth()).send({ period: current });
    const ledger = await request(app).get(`/api/ledger?period=${current}`).set(auth());
    const row = ledger.body.ledgers.find((l) => String(l.tenant) === String(tenant2Id));
    expect(row.rent).toBe(16500);
    expect(row.water).toBe(200);
    expect(row.totalDue).toBe(16700);
  });
});

describe('due date clamping and dashboard aggregation', () => {
  it('clamps day 32 for every ledger due date', async () => {
    const ledgers = await request(app).get('/api/ledger?period=' + shiftPeriod(current, -1)).set(auth());
    for (const ledger of ledgers.body.ledgers) {
      const [y, m, d] = ledger.dueDateBs.split('-').map(Number);
      expect(d).toBeLessThanOrEqual(getBsMonthLength(y, m));
    }
  });

  it('returns accurate dashboard totals', async () => {
    const res = await request(app).get('/api/dashboard/summary').set(auth());
    expect(res.status).toBe(200);
    expect(res.body.stats.activeTenants).toBe(2);
    expect(res.body.stats.occupiedRooms).toBe(2);
    expect(res.body.stats.expectedIncome).toBeGreaterThan(0);
    expect(res.body.counts.total).toBe(2);
    expect(res.body.trend.length).toBe(6);
  });

  it('exports a JSON backup and CSV ledger', async () => {
    const json = await request(app).get('/api/backup/json').set(auth());
    expect(json.status).toBe(200);
    expect(json.body.meta.counts.tenants).toBe(2);
    const csv = await request(app).get('/api/backup/csv/ledgers').set(auth());
    expect(csv.status).toBe(200);
    expect(csv.text.split('\r\n')[0]).toContain('Ledger ID');
  });
});

async function registerTenantPreview() {
  return request(app)
    .post('/api/tenants/preview')
    .set(auth())
    .send({
      name: 'Anish Thapa',
      phone: '9841112201',
      property: propertyId,
      room: roomId,
      originalRent: 15000,
      waterEnabled: true,
      waterCharge: 200,
      dueDay: 5,
      leaseStartBs: shiftPeriod(current, -2) + '-01',
    });
}
