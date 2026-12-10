import express from 'express';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import apiRouter from './routes/v1.js';

const app = express();

app.disable('x-powered-by');
app.use(express.json());
app.use('/api/v1', apiRouter);
app.use(notFound);
app.use(errorHandler);

export default app;
