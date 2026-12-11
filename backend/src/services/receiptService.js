import PDFDocument from 'pdfkit';
import Payment from '../models/Payment.js';
import RentLedger from '../models/RentLedger.js';
import Tenant from '../models/Tenant.js';
import Property from '../models/Property.js';
import Settings from '../models/Settings.js';
import { npr } from '../utils/format.js';
import { formatBsDate } from '../utils/format.js';

const INR = (v) => `NPR ${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * Build a CA-style rent receipt PDF for a payment and return a Buffer.
 */
export async function buildPaymentReceipt(paymentId) {
  const payment = await Payment.findById(paymentId).lean();
  if (!payment) throw new Error('Payment not found');

  const tenant = await Tenant.findById(payment.tenant).lean();
  const settings = await Settings.getSingleton();
  const ledgerIds = (payment.allocations || []).map((a) => a.ledger);
  const ledgers = ledgerIds.length ? await RentLedger.find({ _id: { $in: ledgerIds } }).lean() : [];
  const ledgerById = Object.fromEntries(ledgers.map((l) => [String(l._id), l]));
  const property = ledgers[0]?.property ? await Property.findById(ledgers[0].property).lean() : null;

  const statusLabel =
    payment.voided ? 'VOID' : payment.amount >= ledgers.reduce((s, l) => s + Number(l.totalDue), 0) ? 'PAID' : 'PARTIAL';

  const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true });
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  // ---- Header ----
  doc.font('Helvetica-Bold').fontSize(16).fillColor('#111827').text(settings.orgName || 'GharBhada Rental', { align: 'center' });
  doc.font('Helvetica').fontSize(9).fillColor('#4b5563').text(settings.orgAddress || 'Kathmandu, Nepal', { align: 'center' });
  if (settings.orgPhone) doc.text(`Tel: ${settings.orgPhone}`, { align: 'center' });
  doc.moveDown(0.6);
  doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor('#111827').lineWidth(1.2).stroke();
  doc.moveDown(0.4);
  doc.font('Helvetica-Bold').fontSize(13).fillColor('#111827').text('RENT RECEIPT / VOUCHER', { align: 'center' });
  doc.moveDown(0.6);

  // ---- Meta block ----
  const metaLeft = [
    ['Receipt / Voucher No.', payment.paymentCode],
    ['Date of Issue', new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })],
    ['Billing Period', ledgers.map((l) => l.periodLabelEn).join(', ') || payment.paidOnBs.slice(0, 7)],
    ['Payment Status', statusLabel],
  ];
  const metaRight = [
    ['Paid On (BS)', payment.paidOnBs],
    ['Payment Method', payment.method.toUpperCase()],
    ['Reference / Txn', payment.reference || '—'],
    ['Recorded By', payment.recordedBy || '—'],
  ];

  const startY = doc.y;
  metaLeft.forEach(([k, v], i) => {
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#374151').text(k, 48, startY + i * 14, { width: 130 });
    doc.font('Helvetica').fontSize(9).fillColor('#111827').text(String(v), 182, startY + i * 14, { width: 200 });
  });
  metaRight.forEach(([k, v], i) => {
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#374151').text(k, 390, startY + i * 14, { width: 110 });
    doc.font('Helvetica').fontSize(9).fillColor('#111827').text(String(v), 502, startY + i * 14, { width: 90, align: 'right' });
  });
  doc.y = startY + 4 * 14 + 6;
  doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor('#d1d5db').lineWidth(0.6).stroke();
  doc.moveDown(0.5);

  // ---- Payer & Property block ----
  doc.font('Helvetica-Bold').fontSize(10).fillColor('#111827').text('Payer & Property Details', { underline: false });
  doc.moveDown(0.3);
  const payer = [
    ['Tenant Name', payment.tenantName],
    ['Tenant Code', payment.tenantCode || tenant?.tenantCode || '—'],
    ['Property', property?.name || payment.propertyName || '—'],
    ['Unit / Room', payment.roomNumber || '—'],
    ['Phone', tenant?.phone || '—'],
  ];
  const pStart = doc.y;
  payer.forEach(([k, v], i) => {
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#374151').text(k, 48, pStart + i * 13, { width: 120 });
    doc.font('Helvetica').fontSize(9).fillColor('#111827').text(String(v), 170, pStart + i * 13, { width: 377 });
  });
  doc.y = pStart + payer.length * 13 + 6;
  // Opening balance B/F = outstanding on the affected bills before this payment was recorded.
  const currentPaid = ledgers.reduce((s, l) => s + Number(l.amountPaid || 0), 0);
  const openingBalance = Math.max(0, ledgers.reduce((s, l) => s + Number(l.totalDue || 0), 0) - (currentPaid - Number(payment.amount || 0)));
  doc.font('Helvetica-Bold').fontSize(9).fillColor('#374151').text('Opening Balance (B/F)', 48, doc.y, { width: 120 });
  doc.font('Helvetica').fontSize(9).fillColor('#111827').text(INR(openingBalance > 0 ? openingBalance : 0), 170, doc.y, { width: 377 });
  doc.moveDown(0.8);

  // ---- Itemized table ----
  const tableTop = doc.y;
  const cols = { n: 48, desc: 70, rate: 330, amt: 470 };
  const widths = { n: 22, desc: 260, rate: 140, amt: 77 };
  // header
  doc.rect(48, tableTop, 499, 18).fill('#1f2937');
  doc.font('Helvetica-Bold').fontSize(9).fillColor('#ffffff');
  doc.text('#', cols.n + 4, tableTop + 5, { width: widths.n });
  doc.text('Particulars / Description', cols.desc, tableTop + 5, { width: widths.desc });
  doc.text('Rate / Meter Details', cols.rate, tableTop + 5, { width: widths.rate, align: 'right' });
  doc.text('Amount', cols.amt, tableTop + 5, { width: widths.amt, align: 'right' });

  let rowY = tableTop + 18;
  const rows = [];
  ledgers.forEach((l) => {
    rows.push({ desc: `Base Rent — ${l.periodLabelEn} BS`, rate: `Monthly rent`, amt: Number(l.rent) });
    if (Number(l.water) > 0) {
      rows.push({ desc: `Water charges — ${l.periodLabelEn} BS`, rate: `Water`, amt: Number(l.water) });
    }
    if (Number(l.totalDue) - Number(l.rent) - Number(l.water) !== 0) {
      const adj = Number(l.totalDue) - Number(l.rent) - Number(l.water);
      rows.push({ desc: `Adjustments / Arrears — ${l.periodLabelEn} BS`, rate: 'Adjustment', amt: adj });
    }
  });

  rows.forEach((r, i) => {
    const h = 16;
    if (i % 2 === 1) doc.rect(48, rowY, 499, h).fill('#f9fafb');
    doc.font('Helvetica').fontSize(9).fillColor('#111827');
    doc.text(String(i + 1), cols.n + 4, rowY + 4, { width: widths.n });
    doc.text(r.desc, cols.desc, rowY + 4, { width: widths.desc });
    doc.text(r.rate, cols.rate, rowY + 4, { width: widths.rate, align: 'right' });
    doc.text(INR(r.amt), cols.amt, rowY + 4, { width: widths.amt, align: 'right' });
    rowY += h;
  });

  // subtotal row
  const totalCharges = ledgers.reduce((s, l) => s + Number(l.totalDue), 0);
  doc.rect(48, rowY, 499, 18).fill('#e5e7eb');
  doc.font('Helvetica-Bold').fontSize(9).fillColor('#111827');
  doc.text('Total Charges', cols.desc, rowY + 5, { width: widths.desc });
  doc.text(INR(totalCharges), cols.amt, rowY + 5, { width: widths.amt, align: 'right' });
  rowY += 18 + 6;

  // ---- Payment & balance summary ----
  doc.font('Helvetica-Bold').fontSize(10).fillColor('#111827').text('Payment & Balance Summary', 48, rowY);
  rowY += 14;
  const summary = [
    ['Total Charges', INR(totalCharges)],
    ['Amount Paid', `${INR(payment.amount)}  (${payment.method.toUpperCase()}${payment.reference ? ' · ' + payment.reference : ''})`],
    ['Remaining Due / Advance Credit (C/F)', INR(Math.max(0, totalCharges - Number(payment.amount)))],
  ];
  summary.forEach(([k, v], i) => {
    doc.font('Helvetica').fontSize(9).fillColor('#374151').text(k, 48, rowY + i * 13, { width: 260 });
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#111827').text(v, 308, rowY + i * 13, { width: 239, align: 'right' });
  });
  rowY += summary.length * 13 + 8;

  if (payment.voided) {
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#dc2626').text(`VOIDED: ${payment.voidReason || '—'}`, 48, rowY);
    rowY += 14;
  } else if (Number(payment.amount) < totalCharges) {
    doc.font('Helvetica').fontSize(9).fillColor('#92400e').text('Note: Payment is partial. Balance remains due.', 48, rowY);
    rowY += 14;
  } else if (Number(payment.amount) > totalCharges) {
    doc.font('Helvetica').fontSize(9).fillColor('#1d4ed8').text('Note: Overpayment recorded as advance credit (C/F).', 48, rowY);
    rowY += 14;
  }

  // Pending verification note
  doc.font('Helvetica-Oblique').fontSize(8.5).fillColor('#6b7280').text(
    'This receipt is system-generated. Payments recorded as pending verification are not counted as settled until landlord verification.',
    48,
    rowY,
    { width: 499 }
  );
  rowY += 24;

  // ---- Footer / acknowledgment ----
  doc.moveTo(48, rowY).lineTo(547, rowY).strokeColor('#d1d5db').lineWidth(0.6).stroke();
  rowY += 8;
  doc.font('Helvetica').fontSize(8.5).fillColor('#6b7280').text(
    'Acknowledgment: Received the above amount in good order. Subject to realization of cheques/digital transfers.',
    48,
    rowY,
    { width: 499 }
  );
  rowY += 26;
  doc.font('Helvetica').fontSize(9).fillColor('#111827').text('Tenant Signature: ____________________', 48, rowY);
  doc.text('Landlord / Authorized Signature: ____________________', 300, rowY);

  // status badge in header area (drawn after, using a small rect)
  // (status already shown in meta)

  doc.end();
  return done;
}
