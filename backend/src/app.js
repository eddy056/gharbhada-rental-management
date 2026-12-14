import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import authRoutes from './routes/auth.routes.js';
import propertyRoutes from './routes/property.routes.js';
import roomRoutes from './routes/room.routes.js';
import tenantRoutes from './routes/tenant.routes.js';
import ledgerRoutes from './routes/ledger.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import reminderRoutes from './routes/reminder.routes.js';
import documentRoutes from './routes/document.routes.js';
import automationRoutes from './routes/automation.routes.js';
import backupRoutes from './routes/backup.routes.js';
import rentHistoryRoutes from './routes/rentHistory.routes.js';
import settingsRoutes from './routes/settings.routes.js';
import ratesRoutes from './routes/rates.routes.js';
import cronRoutes from './routes/cron.routes.js';
import partnerRoutes from './routes/partner.routes.js';
import partnerPayoutRoutes from './routes/partnerPayout.routes.js';
import publicRoutes from './routes/public.routes.js';
import { errorHandler, notFound } from './middleware/error.js';
import { adToBsObject } from '../../shared/bsDateEngine.js';

const app = express();

// Render (and Cloudflare) sit in front of the app, so trust one proxy hop when
// resolving the client IP for logs.
app.set('trust proxy', 1);

app.use(
  cors({
    origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',').map((s) => s.trim()) : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== 'test') {
  // Include the client IP so logs are readable; skip health pings to avoid noise.
  const fmt = ':remote-addr :method :url :status :response-time ms - :res[content-length]';
  app.use(morgan(fmt, { skip: (req) => req.path === '/api/health' }));
}

// Health pings are logged once per IP per hour with a count, so the pinger is
// identifiable without one log line every few seconds.
const healthPings = new Map();
const HEALTH_LOG_EVERY_MS = 60 * 60 * 1000;
const HEALTH_TRACK_MAX = 200;

function logHealthPing(req) {
  if (process.env.NODE_ENV === 'test') return;
  const forwarded = req.headers['x-forwarded-for'];
  const ip =
    (typeof forwarded === 'string' && forwarded.split(',')[0].trim()) || req.ip || 'unknown';
  const ua = String(req.headers['user-agent'] || 'no-agent').slice(0, 60);
  const now = Date.now();
  const seen = healthPings.get(ip);

  if (!seen) {
    if (healthPings.size >= HEALTH_TRACK_MAX) {
      const [oldestIp] = [...healthPings.entries()].sort((a, b) => a[1].loggedAt - b[1].loggedAt)[0];
      healthPings.delete(oldestIp);
    }
    healthPings.set(ip, { count: 1, loggedAt: now });
    console.log(`[health] first ping from ${ip} | ua=${ua}`);
    return;
  }

  seen.count += 1;
  if (now - seen.loggedAt >= HEALTH_LOG_EVERY_MS) {
    console.log(`[health] ${seen.count} pings from ${ip} in the last hour | ua=${ua}`);
    seen.count = 0;
    seen.loggedAt = now;
  }
}

// Health endpoint for free hosting (Render/Vercel) keep-alive
app.get('/api/health', (req, res) => {
  logHealthPing(req);
  res.status(200).json({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    bsDate: adToBsObject(new Date()),
  });
});

app.get('/', (_req, res) => {
  res.json({
    name: 'GharBhada — Rental Management System API',
    version: '1.0.0',
    bs: 'Bikram Sambat 2000–2100 offline engine',
    health: '/api/health',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/tenants', tenantRoutes);
app.use('/api/ledger', ledgerRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/automation-logs', automationRoutes);
app.use('/api/backup', backupRoutes);
app.use('/api/rent-history', rentHistoryRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/rates', ratesRoutes);
app.use('/api/cron', cronRoutes);
app.use('/api/partners', partnerRoutes);
app.use('/api/partner-payouts', partnerPayoutRoutes);
app.use('/api/public', publicRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
