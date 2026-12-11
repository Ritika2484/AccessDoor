import { setTimeout } from 'node:timers/promises';

const port = process.env.PORT || '5000';
const deadline = Date.now() + 60_000;

while (Date.now() < deadline) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/v1/health`, {
      signal: AbortSignal.timeout(1000),
    });
    if (response.ok && (await response.json()).service === 'AccessAble') {
      process.exit(0);
    }
  } catch {
    // The API may still be connecting to MongoDB.
  }
  await setTimeout(300);
}

console.error(
  `AccessAble API did not start on port ${port}. Check the API output.`,
);
process.exitCode = 1;
