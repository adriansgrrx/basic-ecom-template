import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import path from 'path';
import { env } from './config/env';
import adminRoutes from './routes/admin';
import contentRoutes from './routes/content';
import orderRoutes from './routes/orders';
import productRoutes from './routes/products';
import { sendError, sendSuccess } from './utils/apiResponse';

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = env.clientOrigin
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      const normalized = origin?.replace(/\/+$/, '');
      if (!normalized || allowedOrigins.includes(normalized)) {
        callback(null, true);
        return;
      }
      callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

app.head('/api/health', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.sendStatus(200);
});

app.get('/api/health', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  sendSuccess(res, {
    status: 'ok',
    dbConnected: mongoose.connection.readyState === 1,
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/admin', adminRoutes);

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    sendError(res, message, 500);
  }
);

async function start(): Promise<void> {
  if (!env.mongodbUri) {
    console.warn('MONGODB_URI is not set in environment variables (skipping DB connection)');
  } else {
    try {
      await mongoose.connect(env.mongodbUri);
      console.log('Connected to MongoDB');
    } catch (err) {
      console.warn('MongoDB connection warning (server starting anyway):', err);
    }
  }

  app.listen(env.port, () => {
    console.log(`API server listening on http://localhost:${env.port}`);
  });
}

void start();
