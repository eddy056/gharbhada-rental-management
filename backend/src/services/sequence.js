import Counter from '../models/Counter.js';

const pad = (n, size = 4) => String(n).padStart(size, '0');

export async function nextTenantCode() {
  const seq = await Counter.next('tenant');
  return `TNT-${pad(seq)}`;
}

export async function nextPaymentCode() {
  const seq = await Counter.next('payment');
  return `PAY-${pad(seq)}`;
}

export async function nextPropertyCode() {
  const seq = await Counter.next('property');
  return `PRP-${pad(seq)}`;
}

export async function nextRoomCode() {
  const seq = await Counter.next('room');
  return `ROM-${pad(seq)}`;
}

export async function nextLogCode() {
  const seq = await Counter.next('automation-log');
  return `ALOG-${pad(seq, 6)}`;
}

export async function nextLedgerCode(period) {
  const seq = await Counter.next(`ledger:${period}`);
  return `LDG-${period}-${pad(seq)}`;
}

export { pad };
