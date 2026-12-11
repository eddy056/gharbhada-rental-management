import AutomationLog from '../models/AutomationLog.js';
import { nextLogCode } from './sequence.js';
import { todayBs } from '../utils/bsHelpers.js';

/** Every automated/sensitive operation writes one immutable automation log row. */
export async function writeAutomationLog({
  operation,
  status = 'success',
  recordsProcessed = 0,
  recordsGenerated = 0,
  amount = null,
  errorDetails = '',
  notes = '',
  user = null,
  userName = 'System',
}) {
  try {
    const logId = await nextLogCode();
    await AutomationLog.create({
      logId,
      operation,
      status,
      recordsProcessed,
      recordsGenerated,
      amount,
      errorDetails,
      notes,
      dateBs: todayBs(),
      dateAd: new Date(),
      user: user?._id || null,
      userName: user?.name || userName,
    });
  } catch (err) {
    // Logging must never break the business operation it describes.
    console.error('Automation log failed:', err.message);
  }
}

export function logFromReq(req, payload) {
  return writeAutomationLog({
    ...payload,
    user: req.user,
    userName: req.user?.name || 'System',
  });
}
