const { User, bcrypt, COOKIE_NAME, cookieOptions, publicUser, setSession } = require('../utils/auth');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function signUp(req, res, next) {
  try {
    const { name, email, password } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 80) {
      return res.status(400).json({ message: 'Please enter your name (up to 80 characters).' });
    }
    if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ message: 'Password must contain at least 8 characters.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ message: 'An account with this email already exists. Please log in.' });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash });
    const token = setSession(res, user);
    res.status(201).json({ user: publicUser(user), token });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists. Please log in.' });
    next(error);
  }
}

async function logIn(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ message: 'Enter your email and password to log in.' });
    }
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: 'That email and password combination was not found.' });
    }
    const token = setSession(res, user);
    res.json({ user: publicUser(user), token });
  } catch (error) { next(error); }
}

function logOut(req, res) {
  res.clearCookie(COOKIE_NAME, cookieOptions);
  res.json({ message: 'You are logged out.' });
}

function currentUser(req, res) {
  res.json({ user: publicUser(req.user) });
}

module.exports = { signUp, logIn, logOut, currentUser };
