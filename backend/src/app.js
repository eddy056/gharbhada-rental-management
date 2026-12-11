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
import { errorHandler, notFound } from './middleware/error.js';
import { adToBsObject } from '../../shared/bsDateEngine.js';

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',').map((s) => s.trim()) : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

// Health endpoint for free hosting (Render/Vercel) keep-alive
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'GharBhada Rental API',
    version: '1.0.0',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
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

app.use(notFound);
app.use(errorHandler);

export default app;
