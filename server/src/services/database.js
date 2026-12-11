import mongoose from 'mongoose';

export function connectDatabase(uri) {
  return mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

export function disconnectDatabase() {
  return mongoose.disconnect();
}

export async function isDatabaseReady() {
  const { db, readyState } = mongoose.connection;
  if (readyState !== 1 || !db) return false;

  try {
    await db.command({ ping: 1 }, { timeoutMS: 2000 });
    return true;
  } catch {
    return false;
  }
}
