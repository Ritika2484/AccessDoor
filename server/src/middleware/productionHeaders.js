const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "object-src 'none'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: https:",
].join('; ');

export function productionHeaders(request, response, next) {
  response.set({
    'Content-Security-Policy': contentSecurityPolicy,
    'Permissions-Policy': 'geolocation=(self)',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
  });
  if (request.secure) {
    response.set('Strict-Transport-Security', 'max-age=31536000');
  }
  next();
}
