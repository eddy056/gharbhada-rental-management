import mongoose from 'mongoose';

let cachedSupport = null;

export async function transactionsSupported() {
  if (cachedSupport !== null) return cachedSupport;
  try {
    const info = await mongoose.connection.db.admin().command({ hello: 1 });
    cachedSupport = Boolean(info.setName) || info.msg === 'isdbgrid';
  } catch {
    cachedSupport = false;
  }
  return cachedSupport;
}

/**
 * Runs `fn(session)` inside a MongoDB transaction when the deployment supports it
 * (Atlas always does). Standalone local MongoDB falls back to direct execution;
 * callers still compensate on failure.
 */
export async function runInTransaction(fn) {
  if (!(await transactionsSupported())) {
    return { result: await fn(null), transactional: false };
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return { result, transactional: true };
  } finally {
    await session.endSession();
  }
}
