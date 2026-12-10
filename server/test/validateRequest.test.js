import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { validateRequest } from '../src/middleware/validateRequest.js';

const app = express();
const schema = z.object({ body: z.object({ name: z.string().trim().min(1) }) });

app.use(express.json());
app.post('/', validateRequest(schema), (_request, response) => {
  response.json(response.locals.validated.body);
});
app.use(errorHandler);

test('passes parsed request data to the route handler', async () => {
  await request(app)
    .post('/')
    .send({ name: '  Sample  ' })
    .expect(200, { name: 'Sample' });
});

test('formats invalid request fields as a JSON error', async () => {
  const response = await request(app).post('/').send({ name: '' }).expect(400);

  expect(response.body).toEqual({
    error: {
      message: 'Invalid request',
      details: [{ path: ['body', 'name'], message: expect.any(String) }],
    },
  });
});
