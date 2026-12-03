import bcrypt from 'bcryptjs';
import { User } from '../models/User';
import { AppError } from '../utils/AppError';
import { signToken } from '../utils/jwt';

interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

interface LoginInput {
  email: string;
  password: string;
}

export async function registerUser(input: RegisterInput) {
  const existing = await User.findOne({ email: input.email }).lean();
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const created = await User.create({
    name: input.name,
    email: input.email,
    passwordHash,
    role: 'admin',
  });

  const user = {
    id: created._id.toString(),
    name: created.name,
    email: created.email,
    role: created.role,
    createdAt: created.createdAt,
  };

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return { user, token };
}

export async function loginUser(input: LoginInput) {
  const userDoc = await User.findOne({ email: input.email }).select('+passwordHash');
  if (!userDoc) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isMatch = await bcrypt.compare(input.password, userDoc.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  const user = {
    id: userDoc._id.toString(),
    name: userDoc.name,
    email: userDoc.email,
    role: userDoc.role,
    createdAt: userDoc.createdAt,
  };

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return { user, token };
}
