import dotenv from 'dotenv';
dotenv.config();

import app from './app.js';
import connectDB from './config/db.js';
import User from './models/User.js';
import Settings from './models/Settings.js';
import AutomationLog from './models/AutomationLog.js';
import { generateMonthlyRent, lastCompletedPeriod, sweepOverdue } from './services/rentEngine.js';
import { currentPeriod, todayBs } from './utils/bsHelpers.js';
import { nextLogCode } from './services/sequence.js';

const PORT = process.env.PORT || 5000;
const HOST = '0.0.0.0';

/** Creates the admin + default settings only when missing — never overwrites data. */
async function bootstrap() {
  const settings = await Settings.getSingleton();
  const userCount = await User.countDocuments();
  if (userCount === 0) {
    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;
    if (email && password) {
      await User.create({ name: 'Administrator', email, password, role: 'admin' });
      console.log(`Seeded administrator account: ${email}`);
    } else {
      console.log('No users yet — register through the web app or set ADMIN_EMAIL/ADMIN_PASSWORD.');
    }
  }
  if ((await AutomationLog.countDocuments()) === 0) {
    await AutomationLog.create({
      logId: await nextLogCode(),
      operation: 'Setup',
      status: 'success',
      notes: `System initialised · default water charge NPR ${settings.defaultWaterCharge}, ${settings.rentIncrementPercent}% increment every ${settings.incrementCycleMonths} months`,
      dateBs: todayBs(),
      dateAd: new Date(),
      userName: 'System',
    });
  }
}

async function maintenanceTick({ generate = false } = {}) {
  try {
    await sweepOverdue();
    if (generate) {
      const settings = await Settings.getSingleton();
      // Only the last fully ended BS month is billable; the running month is skipped.
      if (settings.autoGenerate) await generateMonthlyRent(lastCompletedPeriod(), settings);
    }
  } catch (err) {
    console.error('Maintenance tick failed:', err.message);
  }
}

const start = async () => {
  await connectDB();
  await bootstrap();
  await maintenanceTick({ generate: true });
  app.listen(PORT, HOST, () => {
    console.log(`Server running on http://${HOST}:${PORT}`);
    console.log(
      `Bikram Sambat today: ${todayBs()} · running month: ${currentPeriod()} · billing month: ${lastCompletedPeriod()}`
    );
  });
  // Overdue sweep every 6 hours; auto-billing runs on boot and every 24 hours.
  setInterval(() => maintenanceTick(), 6 * 60 * 60 * 1000).unref();
  setInterval(() => maintenanceTick({ generate: true }), 24 * 60 * 60 * 1000).unref();
};

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
