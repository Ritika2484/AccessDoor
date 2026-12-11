import { HttpError } from '../errors/HttpError.js';
import { User } from '../models/User.js';
import { verifyAccessToken } from '../services/accessTokens.js';

export function authenticationRequired(response) {
  response.set('WWW-Authenticate', 'Bearer');
  return new HttpError(401, 'A valid access token is required.');
}

function findAuthenticatedUser(request) {
  const authorization = request.get('Authorization');
  const token = /^Bearer (\S+)$/i.exec(authorization ?? '')?.[1];
  const secret = request.app.locals.jwtSecret;
  const userId = token && secret && verifyAccessToken(token, secret);

  return userId ? User.findById(userId) : null;
}

export async function authenticate(request, response, next) {
  response.locals.sensitiveRequest = true;
  const user = await findAuthenticatedUser(request);
  if (!user) throw authenticationRequired(response);

  response.locals.user = user;
  next();
}

export async function authenticateOptionally(request, response, next) {
  if (User.db.readyState === 1) {
    const userQuery = findAuthenticatedUser(request);
    if (userQuery) response.locals.user = await userQuery.select('_id');
  }
  next();
}

export function authorizeRoles(...roles) {
  return (_request, response, next) => {
    const { user } = response.locals;
    if (!user) throw authenticationRequired(response);
    if (!roles.includes(user.role))
      throw new HttpError(403, 'Insufficient permissions.');
    next();
  };
}
