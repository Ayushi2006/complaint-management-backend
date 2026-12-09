const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
}, { timestamps: true, versionKey: false });

const User = mongoose.models.User || mongoose.model('User', userSchema);
const COOKIE_NAME = 'haven_session';
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('Set a unique JWT_SECRET environment variable before running in production.');
}
const JWT_SECRET = process.env.JWT_SECRET || 'local-development-secret-change-before-deploying';
const isProduction = process.env.NODE_ENV === 'production';
const cookieOptions = {
  httpOnly: true,
  sameSite: isProduction ? 'none' : 'lax',
  secure: isProduction,
  path: '/api',
};

function publicUser(user) {
  return { id: user.id || String(user._id), name: user.name, email: user.email };
}

function setSession(res, user) {
  const token = jwt.sign({ sub: String(user._id) }, JWT_SECRET, { expiresIn: '7d' });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
  return token;
}

function extractToken(req) {
  const cookieToken = req.cookies?.[COOKIE_NAME];
  if (cookieToken) return cookieToken;
  const authHeader = req.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

async function requireAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) return res.status(401).json({ message: 'Please log in to continue.' });
    const payload = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ message: 'Your session is no longer valid. Please log in again.' });
    req.user = user;
    next();
  } catch {
    res.clearCookie(COOKIE_NAME, cookieOptions);
    res.status(401).json({ message: 'Your session has expired. Please log in again.' });
  }
}

module.exports = { User, bcrypt, COOKIE_NAME, cookieOptions, publicUser, setSession, requireAuth };
