const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: {
    type: String,
    enum: ['student', 'admin'],
    default: 'student',
    required: true,
  },
}, { timestamps: true, versionKey: false });

const User = mongoose.models.User || mongoose.model('User', userSchema);
const COOKIE_NAME = 'haven_session';

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('Set JWT_SECRET before running in production.');
}

const JWT_SECRET =
  process.env.JWT_SECRET || 'local-development-secret-change-before-deploying';

const isProduction = process.env.NODE_ENV === 'production';

const cookieOptions = {
  httpOnly: true,
  sameSite: isProduction ? 'none' : 'lax',
  secure: isProduction,
  path: '/api',
};

function publicUser(user) {
  return {
    id: user.id || String(user._id),
    name: user.name,
    email: user.email,
    role: user.role || 'student',
  };
}

function setSession(res, user) {
  const token = jwt.sign(
    { sub: String(user._id), role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.cookie(COOKIE_NAME, token, {
    ...cookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return token;
}

function extractToken(req) {
  const cookieToken = req.cookies?.[COOKIE_NAME];

  if (cookieToken) return cookieToken;

  const match = (req.get('authorization') || '').match(/^Bearer\s+(.+)$/i);

  return match ? match[1].trim() : null;
}

async function requireAuth(req, res, next) {
  try {
    const token = extractToken(req);

    if (!token) {
      return res.status(401).json({
        message: 'Please log in to continue.',
      });
    }

    const payload = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(payload.sub);

    if (!user) {
      return res.status(401).json({
        message: 'Your session is no longer valid. Please log in again.',
      });
    }

    req.user = user;
    next();
  } catch {
    res.clearCookie(COOKIE_NAME, cookieOptions);

    res.status(401).json({
      message: 'Your session has expired. Please log in again.',
    });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'You do not have permission to perform this action.',
      });
    }

    next();
  };
}

async function ensureAdminAccount() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';

  if (!email || !password) {
    console.warn(
      'ADMIN_EMAIL/ADMIN_PASSWORD not set. Admin account bootstrap skipped.'
    );
    return;
  }

  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD must contain at least 8 characters.');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await User.findOneAndUpdate(
    { email },
    {
      $set: {
        name: process.env.ADMIN_NAME || 'Hostel Administrator',
        passwordHash,
        role: 'admin',
      },
    },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
      runValidators: true,
    }
  );

  console.log(`Admin account ready for ${email}`);
}

module.exports = {
  User,
  bcrypt,
  COOKIE_NAME,
  cookieOptions,
  publicUser,
  setSession,
  requireAuth,
  requireRole,
  ensureAdminAccount,
};