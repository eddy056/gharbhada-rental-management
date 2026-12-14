import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod;
let app;
let token;
let propertyId;
let roomId;
let tenantId;
let paymentId;
let current;
let shiftPeriod;

const auth = () => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  process.env.JWT_SECRET = 'accounting-test-secret';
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
    .send({ name: 'Acct Admin', email: 'acct@test.local', password: 'secret123' });
  token = reg.body.token;

  const prop = await request(app).post('/api/properties').set(auth()).send({
    name: 'Acct Apartments', address: 'Baluwatar', city: 'Kathmandu',
  });
  propertyId = prop.body._id;

  const room = await request(app).post('/api/rooms').set(auth()).send({
    property: propertyId, roomNumber: '101', rentAmount: 15000,
  });
  roomId = room.body._id;
}, 180000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('accounting slice', () => {
  it('registers a tenant and posts rent LedgerEntries', async () => {
    const res = await request(app).post('/api/tenants').set(auth()).send({
      name: 'Acct Tenant',
      phone: '9841112201',
      property: propertyId,
      room: roomId,
      originalRent: 15000,
      waterEnabled: true,
      waterCharge: 200,
      dueDay: 5,
      leaseStartBs: shiftPeriod(current, -2) + '-01',
    });
    expect(res.status).toBe(201);
    tenantId = res.body.tenant._id;

    const LedgerEntry = (await import('../src/models/LedgerEntry.js')).default;
    const entries = await LedgerEntry.find({ tenant: tenantId });
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.some((e) => e.category === 'RENT' && e.entryType === 'DEBIT')).toBe(true);
  });

  it('refuses to bill the running month and keeps existing ended bills', async () => {
    const blocked = await request(app)
      .post('/api/ledger/generate')
      .set(auth())
      .send({ period: shiftPeriod(current, 1) });
    expect(blocked.status).toBe(400);

    const ended = await request(app).post('/api/ledger/generate').set(auth()).send({ period: current });
    expect(ended.status).toBe(200);
    expect(ended.body.generated).toBe(0);

    const LedgerEntry = (await import('../src/models/LedgerEntry.js')).default;
    const entries = await LedgerEntry.find({ tenant: tenantId, billingCycle: current });
    expect(entries.some((e) => e.category === 'RENT')).toBe(true);
  });

  it('records a payment, posts a PAYMENT entry, and serves a PDF receipt', async () => {
    const ledgerRes = await request(app).get(`/api/ledger?period=${current}`).set(auth());
    const ledger = ledgerRes.body.ledgers.find((l) => String(l.tenant) === String(tenantId));
    expect(ledger).toBeTruthy();

    const pay = await request(app).post('/api/payments').set(auth()).send({
      tenantId,
      amount: ledger.totalDue,
      mode: 'specific',
      ledgerId: ledger._id,
      method: 'cash',
      paidOnBs: current + '-05',
    });
    expect(pay.status).toBe(201);
    paymentId = pay.body.payment._id;

    const LedgerEntry = (await import('../src/models/LedgerEntry.js')).default;
    const payEntries = await LedgerEntry.find({ referenceId: pay.body.payment.paymentCode, category: 'PAYMENT' });
    expect(payEntries.length).toBeGreaterThan(0);

    const receipt = await request(app).get(`/api/payments/${paymentId}/receipt`).set(auth());
    expect(receipt.status).toBe(200);
    expect(receipt.headers['content-type']).toContain('application/pdf');
    expect(receipt.body.slice(0, 4).toString()).toBe('%PDF');
  });

  it('voids the payment and marks payment LedgerEntries VOID', async () => {
    const res = await request(app).post(`/api/payments/${paymentId}/void`).set(auth()).send({ reason: 'test void' });
    expect(res.status).toBe(200);

    const LedgerEntry = (await import('../src/models/LedgerEntry.js')).default;
    const voided = await LedgerEntry.find({ referenceId: res.body.payment.paymentCode, status: 'VOID' });
    expect(voided.length).toBeGreaterThan(0);
  });

  it('returns a tenant ledger summary with B/F and C/F', async () => {
    const res = await request(app).get(`/api/tenants/${tenantId}/ledger-summary`).set(auth());
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('openingBalance');
    expect(res.body).toHaveProperty('totalBilled');
    expect(res.body).toHaveProperty('verifiedPaid');
    expect(res.body).toHaveProperty('closingBalance');
    expect(res.body.charges.length).toBeGreaterThan(0);
  });

  it('records an electricity meter snapshot as a LedgerEntry', async () => {
    const res = await request(app).post('/api/ledger/meter').set(auth()).send({
      tenantId,
      billingCycle: current,
      previousReading: 100,
      currentReading: 150,
      ratePerUnit: 10,
    });
    expect(res.status).toBe(201);
    expect(res.body.category).toBe('ELECTRICITY');
    expect(res.body.meter.units).toBe(50);
    expect(res.body.amount).toBe(500);

    const LedgerEntry = (await import('../src/models/LedgerEntry.js')).default;
    const found = await LedgerEntry.findById(res.body._id);
    expect(found).toBeTruthy();
  });
});
