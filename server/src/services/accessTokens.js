import jwt from 'jsonwebtoken';

const issuer = 'accessable-api';
const audience = 'accessable-client';
const algorithm = 'HS256';

export function issueAccessToken(userId, secret) {
  return jwt.sign({}, secret, {
    algorithm,
    issuer,
    audience,
    subject: String(userId),
    expiresIn: '15m',
  });
}

export function verifyAccessToken(token, secret) {
  try {
    const claims = jwt.verify(token, secret, {
      algorithms: [algorithm],
      issuer,
      audience,
    });
    if (
      typeof claims?.sub === 'string' &&
      /^[a-f0-9]{24}$/i.test(claims.sub) &&
      Number.isInteger(claims.exp)
    ) {
      return claims.sub;
    }
  } catch (error) {
    if (!(error instanceof jwt.JsonWebTokenError)) throw error;
  }

  return null;
}
