import { STATUS_CODES } from 'node:http';
import { ZodError } from 'zod';

export function notFound(_request, _response, next) {
  next(Object.assign(new Error('Route not found'), { status: 404 }));
}

export function errorHandler(error, _request, response, next) {
  if (response.headersSent) {
    return next(error);
  }

  if (error instanceof ZodError) {
    const details = error.issues.map(({ path, message }) => ({
      path,
      message,
    }));
    return response
      .status(400)
      .json({ error: { message: 'Invalid request', details } });
  }

  const errorStatus = error.status ?? error.statusCode;
  const status =
    Number.isInteger(errorStatus) && errorStatus >= 400 && errorStatus < 600
      ? errorStatus
      : 500;

  if (status >= 500) {
    console.error(error);
  }

  const message =
    status < 500
      ? (STATUS_CODES[status] ?? 'Request failed')
      : 'Internal server error';
  return response.status(status).json({ error: { message } });
}
