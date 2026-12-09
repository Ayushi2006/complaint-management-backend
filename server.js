const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
require('./utils/loadEnv')();
const complaintRoutes = require('./routes/complaintRoutes');
const authRoutes = require('./routes/authRoutes');
const { requireAuth } = require('./utils/auth');
const { connectDatabase } = require('./utils/complaintStorage');

const app = express();
const PORT = process.env.PORT || 5000;
const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.set('trust proxy', 1);
app.use(cors({
  origin(origin, callback) {
    if (!origin || !allowedOrigins.length || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    const err = new Error('Origin not allowed by CORS.');
    err.status = 403;
    return callback(err);
  },
  credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'Hostel Complaint Management API is running.' });
});

app.get('/api', (req, res) => {
  res.json({ message: 'Hostel Complaint Management API is running.' });
});

app.use('/api/auth', authRoutes);
app.use('/api/complaints', requireAuth, complaintRoutes);

// Return a clear response when a URL does not match any route.
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found.' });
});

// Handle malformed JSON and unexpected errors in one place.
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ message: 'Request body must contain valid JSON.' });
  }
  if (err.status === 403) {
    return res.status(403).json({ message: err.message });
  }

  console.error(err);
  res.status(500).json({ message: 'An unexpected server error occurred.' });
});

async function start() {
  try {
    await connectDatabase();
    app.listen(PORT, "0.0.0.0", () => console.log(`Server is running at http://localhost:${PORT}`));
  } catch (error) {
    console.error('Could not connect to MongoDB. Check that MongoDB is running and MONGODB_URI is correct.');
    console.error(error.message);
    process.exit(1);
  }
}

start();
