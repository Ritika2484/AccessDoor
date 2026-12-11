import { authenticationRequired } from '../middleware/authenticate.js';
import { User } from '../models/User.js';
import { issueAccessToken } from '../services/accessTokens.js';
import { loginUser, registerUser } from '../services/authService.js';

function publicProfile(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    accessibilityPreferences: user.accessibilityPreferences,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function register(request, response) {
  const user = await registerUser(response.locals.validated.body);
  response.status(201).json({
    accessToken: issueAccessToken(user._id, request.app.locals.jwtSecret),
    user: publicProfile(user),
  });
}

export async function login(request, response) {
  const user = await loginUser(response.locals.validated.body);
  response.json({
    accessToken: issueAccessToken(user._id, request.app.locals.jwtSecret),
    user: publicProfile(user),
  });
}

export function getCurrentUser(_request, response) {
  response.json({ user: publicProfile(response.locals.user) });
}

async function savePreferences(response, accessibilityPreferences) {
  const user = await User.findByIdAndUpdate(
    response.locals.user._id,
    { $set: { accessibilityPreferences } },
    { returnDocument: 'after', runValidators: true },
  );

  if (!user) throw authenticationRequired(response);
  return user;
}

export async function updatePreferences(_request, response) {
  const { accessibilityPreferences } = response.locals.validated.body;
  const user = await savePreferences(response, accessibilityPreferences);
  response.json({ user: publicProfile(user) });
}

export async function updatePreferredFeatures(_request, response) {
  const { preferredFeatures } = response.locals.validated.body;
  const user = await savePreferences(response, preferredFeatures);
  response.json({
    user: { ...publicProfile(user), preferredFeatures: user.preferredFeatures },
  });
}
