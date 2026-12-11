import request from 'supertest';
import app from '../src/app.js';

test('reports AccessAble API liveness', async () => {
  await request(app)
    .get('/api/v1/health')
    .expect('Content-Type', /application\/json/)
    .expect(200, { status: 'ok', service: 'AccessAble' });
});

test('reports unavailable readiness when MongoDB is disconnected', async () => {
  await request(app)
    .get('/api/v1/ready')
    .expect('Cache-Control', 'no-store')
    .expect(503, { status: 'unavailable', service: 'AccessAble' });
});

test('returns a JSON error for unknown routes', async () => {
  await request(app)
    .get('/api/v1/missing')
    .expect(404, { error: { message: 'Not Found' } });
});

test('returns a JSON error for malformed JSON without echoing the payload', async () => {
  await request(app)
    .post('/api/v1/health')
    .type('json')
    .send('{invalid}')
    .expect(400, { error: { message: 'Bad Request' } });
});
