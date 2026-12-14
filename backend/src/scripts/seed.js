/**
 * Workspace loader.
 *
 *   npm run seed                  demo data (refuses to overwrite real data)
 *   npm run seed -- --force       replace everything with the demo dataset
 *   npm run seed -- --empty --force   wipe everything, keep only the admin account
 *
 * The admin name comes from ADMIN_NAME (default "Aaditya Regmi").
 */
import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.js';
import Property from '../models/Property.js';
import Room from '../models/Room.js';
import Tenant from '../models/Tenant.js';
import RentLedger from '../models/RentLedger.js';
import Payment from '../models/Payment.js';
import RentHistory from '../models/RentHistory.js';
import AutomationLog from '../models/AutomationLog.js';
import Settings from '../models/Settings.js';
import Document from '../models/Document.js';
import Reminder from '../models/Reminder.js';
import Counter from '../models/Counter.js';
import LedgerEntry from '../models/LedgerEntry.js';
import RateSnapshot from '../models/RateSnapshot.js';
import { nextPaymentCode, nextPropertyCode, nextRoomCode, nextTenantCode } from '../services/sequence.js';
import {
  generateMonthlyRent,
  incrementSchedule,
  rentForPeriod,
  statusFor,
  sweepOverdue,
} from '../services/rentEngine.js';
import { bsToUtcDate, currentPeriod, shiftPeriod, todayBs } from '../utils/bsHelpers.js';

const VIEWER = { name: 'System Seeder' };
const ADMIN_NAME = process.env.ADMIN_NAME || 'Aaditya Regmi';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@rental.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const FORCE = process.argv.includes('--force') || process.env.SEED_FORCE === '1';
const EMPTY = process.argv.includes('--empty') || process.env.SEED_EMPTY === '1';

async function clearAll() {
  await Promise.all([
    User.deleteMany({}),
    Property.deleteMany({}),
    Room.deleteMany({}),
    Tenant.deleteMany({}),
    RentLedger.deleteMany({}),
    Payment.deleteMany({}),
    RentHistory.deleteMany({}),
    AutomationLog.deleteMany({}),
    Settings.deleteMany({}),
    Document.deleteMany({}),
    Reminder.deleteMany({}),
    Counter.deleteMany({}),
    LedgerEntry.deleteMany({}),
    RateSnapshot.deleteMany({}),
  ]);
}

async function run() {
  await connectDB();

  const tenantCount = await Tenant.countDocuments();
  if (tenantCount > 0 && !FORCE) {
    console.log(`\nDatabase already has ${tenantCount} tenant(s). Nothing was changed.`);
    console.log('Run `npm run seed -- --force` only if you want to replace the data with demo records.\n');
    await mongoose.disconnect();
    return;
  }
  if (tenantCount > 0) {
    console.log(
      EMPTY ? '--force supplied: wiping all records and keeping only the admin account.' : '--force supplied: replacing existing data with the demo dataset.'
    );
  }

  if (EMPTY) {
    console.log('Creating a clean workspace with no rent data…');
    await clearAll();

    await User.create({
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      phone: process.env.ADMIN_PHONE || '',
      role: 'admin',
    });

    await Settings.create({
      orgName: process.env.ORG_NAME || 'GharBhada Rental',
      orgPhone: process.env.ORG_PHONE || '+977 9819775537',
      orgEmail: process.env.ORG_EMAIL || 'eddytiano@gmail.com',
      whatsappNumber: process.env.ORG_WHATSAPP || '+977 9819775537',
      viberNumber: process.env.ORG_VIBER || '+977 9819775537',
      siteTagline: 'Comfortable rental homes in Ratnanagar, Chitwan.',
      orgAddress: process.env.ORG_ADDRESS || 'Ratnanagar Tandi-02, Chitwan',
      currency: 'NPR',
      defaultWaterCharge: 200,
      waterEnabledByDefault: true,
      rentIncrementPercent: 10,
      incrementCycleMonths: 24,
      defaultDueDay: 5,
      autoGenerate: true,
    });

    console.log('\nEmpty workspace ready.');
    console.log('  Properties: 0');
    console.log('  Rooms:      0');
    console.log('  Tenants:    0');
    console.log('  Bills:      0');
    console.log('  Payments:   0');
    console.log(`  Admin:      ${ADMIN_NAME} <${ADMIN_EMAIL}>\n`);
    await mongoose.disconnect();
    return;
  }

  console.log('Creating fresh demo workspace…');
  await clearAll();

  const admin = await User.create({
    name: ADMIN_NAME,
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    phone: '9801234567',
    role: 'admin',
  });

  const settings = await Settings.create({
    orgName: 'GharBhada Rental',
    orgPhone: '+977 9819775537',
    orgEmail: 'eddytiano@gmail.com',
    whatsappNumber: '+977 9819775537',
    viberNumber: '+977 9819775537',
    siteTagline: 'Comfortable rental homes in Ratnanagar, Chitwan.',
    orgAddress: 'Ratnanagar Tandi-02, Chitwan',
    currency: 'NPR',
    defaultWaterCharge: 200,
    waterEnabledByDefault: true,
    rentIncrementPercent: 10,
    incrementCycleMonths: 24,
    defaultDueDay: 5,
    autoGenerate: true,
  });

  const properties = await Property.create([
    {
      propertyCode: await nextPropertyCode(),
      name: 'Shanti Apartments',
      address: 'Ward 6, Baluwatar',
      city: 'Kathmandu',
      type: 'apartment',
      floors: 4,
      ownerName: 'Ramesh Karki',
      ownerPhone: '9851001122',
      notes: 'Family building with rooftop access and parking.',
    },
    {
      propertyCode: await nextPropertyCode(),
      name: 'Fewa View House',
      address: 'Ward 8, Lakeside',
      city: 'Pokhara',
      type: 'house',
      floors: 2,
      ownerName: 'Bimala Gurung',
      ownerPhone: '9846002233',
      notes: 'Lake-facing house, popular with students.',
    },
    {
      propertyCode: await nextPropertyCode(),
      name: 'New Road Complex',
      address: 'Ward 22, New Road',
      city: 'Kathmandu',
      type: 'commercial',
      floors: 3,
      ownerName: 'Sita Traders',
      ownerPhone: '9851003344',
      notes: 'Ground floor shops, first floor offices.',
    },
  ]);

  const roomSpecs = [
    [0, '101', 1, '2BHK', 28000, 56000, ['parking', 'water-tank', 'balcony']],
    [0, '102', 1, '1BHK', 18000, 36000, ['parking', 'water-tank']],
    [0, '201', 2, '2BHK', 30000, 60000, ['parking', 'balcony', 'solar']],
    [0, '202', 2, '1BHK', 19000, 38000, ['parking', 'solar']],
    [0, '301', 3, '3BHK', 42000, 84000, ['parking', 'balcony', 'solar', 'lift']],
    [1, 'A1', 0, '1BHK', 16000, 32000, ['water-tank']],
    [1, 'A2', 0, '1BHK', 16500, 33000, ['water-tank']],
    [1, 'B1', 1, '2BHK', 24000, 48000, ['balcony']],
    [2, 'S1', 0, 'shop', 55000, 165000, ['road-facing', '3-phase']],
    [2, 'O1', 1, 'office', 48000, 96000, ['lift', 'parking']],
  ];
  const rooms = [];
  for (const [pi, roomNumber, floor, type, rentAmount, deposit, facilities] of roomSpecs) {
    rooms.push(
      await Room.create({
        roomCode: await nextRoomCode(),
        property: properties[pi]._id,
        roomNumber,
        floor,
        type,
        rentAmount,
        deposit,
        facilities,
      })
    );
  }

  const tenantSpecs = [
    ['Anish Thapa', '9841112201', 0, 27000, 4, 6],
    ['Priya Sharma', '9851223302', 1, 18000, 5, 6],
    ['Bibek Adhikari', '9841334403', 2, 29500, 3, 6],
    ['Sunita Rai', '9861445504', 3, 19000, 7, 6],
    ['Hari Bahadur KC', '9851556605', 4, 38000, 5, 26],
    ['Muna Lama', '9841667706', 5, 16000, 10, 6],
    ['Rajan Bhattarai', '9861778807', 6, 16500, 5, 6],
    ['Kritika Poudel', '9851889908', 8, 55000, 2, 6],
  ];

  const tenants = [];
  for (let i = 0; i < tenantSpecs.length; i++) {
    const [name, phone, roomIndex, originalRent, dueDay, monthsAgo] = tenantSpecs[i];
    const room = rooms[roomIndex];
    const leaseStart = `${shiftPeriod(currentPeriod(), -monthsAgo)}-01`;
    const waterEnabled = i !== 3;
    const draft = {
      name,
      phone,
      leaseStartBs: leaseStart,
      originalRent,
      waterEnabled,
      waterCharge: 200,
      dueDay,
    };
    const tenant = await Tenant.create({
      tenantCode: await nextTenantCode(),
      name,
      phone,
      email: `${name.split(' ')[0].toLowerCase()}@example.com`,
      idType: 'citizenship',
      idNumber: `SW-${1000 + i}-${20 + i}`,
      permanentAddress: ['Sundhara, Kathmandu', 'Maharajgunj', 'Kalanki', 'Lekhnath', 'Chabahil', 'Baglung', 'Butwal', 'Banepa'][i],
      emergencyContactName: ['Bishnu Thapa', 'Kiran Sharma', 'Rita Adhikari', 'Dawa Rai', 'Gita KC', 'Pema Lama', 'Sita Bhattarai', 'Deepak Poudel'][i],
      emergencyContactPhone: `98410000${10 + i}`,
      property: room.property,
      room: room._id,
      originalRent,
      monthlyRent: rentForPeriod(draft, currentPeriod(), settings).rent,
      waterEnabled,
      waterCharge: 200,
      dueDay,
      leaseStartBs: leaseStart,
      leaseStartAd: bsToUtcDate(leaseStart),
      status: 'active',
      notes: i === 4 ? 'Long-term tenant — one 10% increment already applied.' : '',
      createdBy: admin._id,
    });
    room.status = 'occupied';
    await room.save();

    // Increment history up to today for this lease.
    const schedule = incrementSchedule(tenant, settings, currentPeriod());
    for (const row of schedule.rows) {
      await RentHistory.create({
        tenant: tenant._id,
        tenantCode: tenant.tenantCode,
        tenantName: tenant.name,
        originalRent: tenant.originalRent,
        incrementNumber: row.incrementNumber,
        effectiveBs: row.effectiveBs,
        effectiveAd: row.effectiveAd,
        previousRent: row.previousRent,
        increasePercent: row.increasePercent,
        newRent: row.newRent,
        notes: `${row.increasePercent}% compounding increment after ${settings.incrementCycleMonths} months`,
      });
    }
    tenants.push(tenant);
  }

  // One room under maintenance for a realistic vacancy mix.
  await Room.updateOne({ _id: rooms[9]._id }, { status: 'maintenance' });

  console.log('Generating Bikram Sambat rent bills…');
  for (let offset = -26; offset <= -1; offset++) {
    const period = shiftPeriod(currentPeriod(), offset);
    await generateMonthlyRent(period, settings);
  }

  console.log('Recording payments…');
  const methods = ['cash', 'bank', 'digital', 'other'];
  const current = currentPeriod();
  let paymentSeq = 0;
  for (let ti = 0; ti < tenants.length; ti++) {
    const tenant = tenants[ti];
    const ledgers = await RentLedger.find({ tenant: tenant._id }).sort({ period: 1 });
    const allocations = [];
    for (const ledger of ledgers) {
      const isLatest = ledger.period === shiftPeriod(current, -1);
      let take = 0;
      if (!isLatest) take = Number(ledger.totalDue);
      else if (ti < 5) take = Number(ledger.totalDue);
      else if (ti === 5) take = Math.round(Number(ledger.totalDue) * 0.4);
      if (take <= 0) continue;
      allocations.push({ ledger: ledger._id, period: ledger.period, amount: take });
      ledger.amountPaid = take;
      ledger.status = statusFor(ledger);
      await ledger.save();
    }
    if (!allocations.length) continue;

    await Payment.create({
      paymentCode: await nextPaymentCode(),
      tenant: tenant._id,
      tenantCode: tenant.tenantCode,
      tenantName: tenant.name,
      propertyName: properties.find((p) => String(p._id) === String(tenant.property))?.name || '',
      roomNumber: rooms.find((r) => String(r._id) === String(tenant.room))?.roomNumber || '',
      amount: allocations.reduce((s, a) => s + a.amount, 0),
      allocations,
      method: methods[ti % methods.length],
      reference: `TXN${8000 + ti}`,
      paidOnBs: `${current}-05`,
      paidOnAd: bsToUtcDate(`${current}-05`),
      recordedBy: admin.name,
      notes: 'Demo collection (oldest months settled)',
    });
    paymentSeq += 1;
  }

  await sweepOverdue();

  await Document.create([
    {
      title: 'Shanti Apartments — rental agreement (Anish Thapa)',
      category: 'agreement',
      property: properties[0]._id,
      tenant: tenants[0]._id,
      bsYear: '2082',
      url: 'https://drive.google.com/file/d/demo-agreement-2082/view',
      notes: 'Signed 2-year agreement, 10% increment after 24 months.',
      uploadedBy: admin.name,
    },
    {
      title: 'Citizenship copy — Priya Sharma',
      category: 'id',
      property: properties[0]._id,
      tenant: tenants[1]._id,
      bsYear: '2082',
      url: 'https://drive.google.com/file/d/demo-citizenship/view',
      notes: 'Verified against original.',
      uploadedBy: admin.name,
    },
    {
      title: 'Fewa View House — property photos',
      category: 'photo',
      property: properties[1]._id,
      bsYear: '2082',
      url: 'https://drive.google.com/drive/folders/demo-fewa-photos',
      notes: 'Handover photos from Mangsir.',
      uploadedBy: admin.name,
    },
  ]);

  const logSeed = [
    ['Tenant Registration', 'success', 9, 5, `${tenants[4].tenantCode} ${tenants[4].name} registered with historical rent from ${shiftPeriod(current, -26)}`],
    ['Historical Rent Generation', 'success', 26, 26, 'Historical bills generated for the demo portfolio'],
    ['Monthly Rent Generation', 'success', tenants.length, tenants.length, `Automatic billing completed for ${current}`],
    ['Payment Entry', 'success', 8, 8, 'Demo collections recorded across the portfolio'],
    ['Reminder Prepared', 'success', 1, 0, `WhatsApp reminder prepared for ${tenants[6].name}`],
    ['Backup Export', 'success', 8, 0, 'Demo JSON backup completed'],
  ];
  let logSeq = 1;
  for (const [operation, status, processed, generated, notes] of logSeed) {
    await AutomationLog.create({
      logId: `ALOG-${String(logSeq++).padStart(6, '0')}`,
      operation,
      status,
      recordsProcessed: processed,
      recordsGenerated: generated,
      notes,
      dateBs: todayBs(),
      dateAd: new Date(),
      userName: VIEWER.name,
      user: admin._id,
    });
  }
  await Counter.findByIdAndUpdate('automation-log', { seq: logSeq - 1 }, { upsert: true });

  const [ledgerCount, paymentCount] = await Promise.all([RentLedger.countDocuments(), Payment.countDocuments()]);
  console.log('\nDemo workspace ready.');
  console.log(`  Properties: ${properties.length}`);
  console.log(`  Rooms:      ${rooms.length} (1 under maintenance)`);
  console.log(`  Tenants:    ${tenants.length} (1 long-term with a completed increment)`);
  console.log(`  Bills:      ${ledgerCount}`);
  console.log(`  Payments:   ${paymentCount} (multi-month allocations)`);
  console.log(`\nLogin: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}\n`);

  await mongoose.disconnect();
  process.exit(0);
}

run().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});
