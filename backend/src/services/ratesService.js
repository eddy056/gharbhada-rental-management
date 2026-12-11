import mongoose from 'mongoose';
import RateSnapshot from '../models/RateSnapshot.js';

export const GOLD_API = 'https://api.fenegosida.org/api/website/v1/Dashboard/today';
export const FX_API = 'https://open.er-api.com/v6/latest/EUR';
export const GOLD_TTL = 30 * 60 * 1000;
export const FX_TTL = 60 * 60 * 1000;

const cache = { gold: null, goldAt: 0, fx: null, fxAt: 0 };

/** Test hook: drop the in-memory cache so the next call hits the sources again. */
export function resetRatesCache() {
  cache.gold = null;
  cache.goldAt = 0;
  cache.fx = null;
  cache.fxAt = 0;
}

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(9000) });
  if (!res.ok) throw new Error(`${url} responded ${res.status}`);
  return res.json();
}

const dayKey = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
};

/** Persist a daily snapshot; history is best-effort and never blocks a response. */
async function recordSnapshot(date, patch) {
  if (!date || mongoose.connection.readyState !== 1) return;
  try {
    await RateSnapshot.updateOne({ date }, { $set: patch }, { upsert: true });
  } catch (err) {
    console.warn('[rates] snapshot skipped:', err.message);
  }
}

async function loadGold() {
  if (cache.gold && Date.now() - cache.goldAt < GOLD_TTL) return cache.gold;
  try {
    const rows = await getJson(GOLD_API);
    const tola = Array.isArray(rows)
      ? rows.find((r) => String(r.rateType).includes('सुन') && String(r.rateType).includes('तोला'))
      : null;
    if (!tola) throw new Error('Gold per-tola rate missing from response');
    cache.gold = {
      perTola: Number(tola.todayBaseRatePerGram),
      previousPerTola: Number(tola.yestardayBaseRatePerGram) || null,
      asOf: tola.todayDate || null,
    };
    cache.goldAt = Date.now();

    const today = dayKey(tola.todayDate);
    await recordSnapshot(today, { goldPerTola: cache.gold.perTola });
    const previousDay = dayKey(tola.yestardayDate);
    if (previousDay && cache.gold.previousPerTola) {
      // Keep a real observation for the day if one already exists.
      await RateSnapshot.updateOne(
        { date: previousDay },
        { $setOnInsert: { goldPerTola: cache.gold.previousPerTola } },
        { upsert: true }
      ).catch(() => {});
    }
    return cache.gold;
  } catch (err) {
    console.warn('[rates] gold unavailable:', err.message);
    return cache.gold;
  }
}

async function loadFx() {
  if (cache.fx && Date.now() - cache.fxAt < FX_TTL) return cache.fx;
  try {
    const data = await getJson(FX_API);
    const npr = Number(data?.rates?.NPR);
    if (!npr) throw new Error('NPR rate missing from response');
    cache.fx = {
      eurNpr: npr,
      asOf: data.time_last_update_utc || null,
    };
    cache.fxAt = Date.now();
    await recordSnapshot(dayKey(data.time_last_update_utc), { eurNpr: npr });
    return cache.fx;
  } catch (err) {
    console.warn('[rates] FX unavailable:', err.message);
    return cache.fx;
  }
}

/** Today's gold (per tola) and EUR→NPR rates, cached and snapshot-backed. */
export async function getTodayRates() {
  const [gold, fx] = await Promise.all([loadGold(), loadFx()]);

  return {
    gold: gold
      ? {
          ...gold,
          change: gold.previousPerTola ? gold.perTola - gold.previousPerTola : null,
        }
      : null,
    fx: fx ? { ...fx, pair: 'EUR/NPR' } : null,
    fetchedAt: new Date().toISOString(),
    sources: {
      gold: 'Federation of Nepal Gold & Silver Dealers Association',
      fx: 'open.er-api.com',
    },
  };
}

/** Ascending daily points for the last `days` calendar days. */
export async function getRateHistory(days = 30) {
  if (mongoose.connection.readyState !== 1) return [];
  const since = new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const rows = await RateSnapshot.find({ date: { $gte: since } })
    .sort({ date: 1 })
    .lean();
  return rows
    .filter((r) => r.goldPerTola != null || r.eurNpr != null)
    .map((r) => ({
      date: r.date,
      gold: r.goldPerTola ?? null,
      eurNpr: r.eurNpr ?? null,
    }));
}
