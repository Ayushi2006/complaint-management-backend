const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

require('./utils/loadEnv')();

const complaintRoutes = require('./routes/complaintRoutes');

const authRoutes = require('./routes/authRoutes');
 
const {
  requireAuth,
  ensureAdminAccount,
} = require('./utils/auth');

const {
  connectDatabase,
} = require('./utils/complaintStorage');

const app = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = (
  process.env.FRONTEND_URL || 'http://localhost:5173'
)
  .split(',')
  .map((value) => value.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.set('trust proxy', 1);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    const error = new Error(
      'Origin not allowed by CORS. Add your frontend URL to FRONTEND_URL.'
    );

    error.status = 403;
    callback(error);
  },
  credentials: true,
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Hostel Complaint Management API is running.',
  });
});

app.get('/api', (req, res) => {
  res.json({
    message: 'Hostel Complaint Management API is running.',
  });
});

app.use('/api/auth', authRoutes);

app.use(
  '/api/complaints',
  requireAuth,
  complaintRoutes
);

app.use((req, res) => {
  res.status(404).json({
    message: 'Route not found.',
  });
});

app.use((err, req, res, next) => {
  if (
    err instanceof SyntaxError &&
    err.status === 400 &&
    'body' in err
  ) {
    return res.status(400).json({
      message: 'Request body must contain valid JSON.',
    });
  }

  if (err.status === 403) {
    return res.status(403).json({
      message: err.message,
    });
  }

  console.error(err);

  res.status(err.status || 500).json({
    message:
      err.name === 'ValidationError'
        ? err.message
        : 'An unexpected server error occurred.',
  });
});

async function start() {
  try {
    await connectDatabase();
    await ensureAdminAccount();

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server listening on port ${PORT}`);
    });
  } catch (error) {
    console.error('Server startup failed:', error.message);
    process.exit(1);
  }
}

start();
