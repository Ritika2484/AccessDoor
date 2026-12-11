import { z } from 'zod';
import { readEnvironment } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import {
  connectDatabase,
  disconnectDatabase,
} from '../src/services/database.js';

try {
  const args = process.argv.slice(2);
  const email = z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email())
    .safeParse(args[0]);
  if (args.length !== 1 || !email.success) {
    throw new Error(
      'Provide exactly one email for an existing AccessAble account.',
    );
  }

  const { MONGODB_URI } = readEnvironment();
  if (!MONGODB_URI)
    throw new Error('Set MONGODB_URI before running this command.');
  await connectDatabase(MONGODB_URI);
  await User.init();
  const result = await User.updateOne(
    { email: email.data },
    { $set: { role: 'admin' } },
    { runValidators: true },
  );
  if (!result.matchedCount)
    throw new Error('No account matches the supplied email.');
  console.info('The selected account has administrator access.');
} catch (error) {
  console.error(
    error instanceof Error && error.name === 'Error'
      ? error.message
      : 'Administrator promotion could not be completed.',
  );
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
