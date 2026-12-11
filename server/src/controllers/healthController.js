import { isDatabaseReady } from '../services/database.js';

export function getHealth(_request, response) {
  response.set('Cache-Control', 'no-store').json({
    status: 'ok',
    service: 'AccessAble',
  });
}

export async function getReadiness(_request, response) {
  const ready = await isDatabaseReady();
  response
    .set('Cache-Control', 'no-store')
    .status(ready ? 200 : 503)
    .json({ status: ready ? 'ready' : 'unavailable', service: 'AccessAble' });
}
