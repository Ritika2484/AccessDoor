export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.status = status;
    this.details = Array.isArray(details) ? details : [];
  }
}

export async function apiRequest(
  path,
  { body, token, signal, method = body ? 'POST' : 'GET' } = {},
) {
  const response = await fetch(`/api/v1${path}`, {
    method,
    signal,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return null;
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) {
    throw new ApiError(
      payload?.error?.message ?? 'The service is unavailable right now.',
      response.status,
      payload?.error?.details,
    );
  }

  return payload;
}
