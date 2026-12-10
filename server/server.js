import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import authRoutes from './routes/auth.js';
import stationRoutes from './routes/stations.js';
import vehicleRoutes from './routes/vehicle.js';
import recommendationRoutes from './routes/recommendations.js';
import bookingRoutes from './routes/bookings.js';
import forecastRoutes from './routes/forecast.js';
import adminRoutes from './routes/admin.js';

dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)) });

if (!process.env.JWT_SECRET?.trim()) {
  throw new Error('JWT_SECRET is missing. Add a private JWT_SECRET value to server/.env.');
}

const app = express();
const port = Number(process.env.PORT || 8000);
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/evcharge';
if (process.env.NODE_ENV === 'production' && !process.env.MONGODB_URI?.trim()) {
  throw new Error('MONGODB_URI is missing in production environment.');
}

const allowedOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.set('trust proxy', 1);
app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    const normalized = origin.replace(/\/+$/, '');
    if (allowedOrigins.includes(normalized)) return callback(null, true);
    return callback(new Error(`Origin ${origin} is not allowed by CORS`));
  },
  credentials: true
}));
app.use(express.json());

app.get('/', (req, res) => res.json({ service: 'ChargeWise API', status: 'ok', health: '/api/health' }));
app.get('/api/health', (req, res) => res.json({
  status: 'ok',
  db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
}));
app.use('/api/auth', authRoutes);
app.use('/api/stations', stationRoutes);
app.use('/api/vehicle', vehicleRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/demand', forecastRoutes);
app.use('/api/admin', adminRoutes);

mongoose.connect(mongoUri)
  .then(() => app.listen(port, '0.0.0.0', () => console.log(`ChargeWise API listening on port ${port}`)))
  .catch((error) => {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  });
