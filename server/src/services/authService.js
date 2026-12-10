import argon2 from 'argon2';
import bcrypt from 'bcrypt';
import { bcryptCost, bcryptPasswordByteLimit } from '../config/auth.js';
import { HttpError } from '../errors/HttpError.js';
import { User } from '../models/User.js';

// This hash is only used to do comparable work when the account is absent.
const dummyPasswordHash =
  '$2b$12$a3nWqYtkukkdR3W6o5Qx9OoOsUPFR2n69SYqIopDtLS.7c/JTVMU2';

export async function registerUser({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, bcryptCost);

  try {
    return await User.create({ name, email, passwordHash, role: 'user' });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) {
      throw new HttpError(409, 'That email address is already registered.');
    }
    throw error;
  }
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const passwordHash = user?.passwordHash ?? dummyPasswordHash;
  const legacyHash = passwordHash.startsWith('$argon2id$');
  const fitsBcrypt =
    Buffer.byteLength(password, 'utf8') <= bcryptPasswordByteLimit;
  const matches = legacyHash
    ? await argon2.verify(passwordHash, password)
    : await bcrypt.compare(password, passwordHash);

  if (!user?.passwordHash || !matches || (!legacyHash && !fitsBcrypt)) {
    throw new HttpError(401, 'Invalid email or password.');
  }

  if (legacyHash && fitsBcrypt) {
    await User.updateOne(
      { _id: user._id, passwordHash },
      { $set: { passwordHash: await bcrypt.hash(password, bcryptCost) } },
      { runValidators: true },
    );
  }

  return user;
}
