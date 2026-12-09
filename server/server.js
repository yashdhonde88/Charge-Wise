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
const allowedOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';

app.use(cors({ origin: allowedOrigin, credentials: true }));
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/stations', stationRoutes);
app.use('/api/vehicle', vehicleRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/demand', forecastRoutes);
app.use('/api/admin', adminRoutes);

mongoose.connect(mongoUri)
  .then(() => app.listen(port, () => console.log(`ChargeWise API listening on port ${port}`)))
  .catch((error) => {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  });
