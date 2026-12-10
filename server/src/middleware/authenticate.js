import { HttpError } from '../errors/HttpError.js';
import { User } from '../models/User.js';
import { verifyAccessToken } from '../services/accessTokens.js';

export function authenticationRequired(response) {
  response.set('WWW-Authenticate', 'Bearer');
  return new HttpError(401, 'A valid access token is required.');
}

export async function authenticate(request, response, next) {
  const authorization = request.get('Authorization');
  const token = /^Bearer (\S+)$/i.exec(authorization ?? '')?.[1];
  const secret = request.app.locals.jwtSecret;
  const userId = token && secret && verifyAccessToken(token, secret);

  if (!userId) throw authenticationRequired(response);

  const user = await User.findById(userId);
  if (!user) throw authenticationRequired(response);

  response.locals.user = user;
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
