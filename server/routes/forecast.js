import express from 'express';
import { Station } from '../models/index.js';

const router = express.Router();

router.get('/forecast', async (req, res) => {
  try {
    const filter = req.query.station_id ? { _id: req.query.station_id } : {};
    const stations = await Station.find(filter);
    const forecasts = stations.flatMap((station) => Array.from({ length: 24 }, (_, hour) => ({
      station_id: station._id,
      station_name: station.name,
      hour,
      predicted_demand_percent: Math.min(95, Math.max(
        10,
        35 + (hour >= 16 && hour <= 20 ? 25 : 0) + (station.occupied_count || 0) * 8
      ))
    })));

    res.json({
      model: 'occupancy-based baseline',
      generated_at: new Date().toISOString(),
      source: 'station occupancy records',
      forecasts
    });
  } catch (error) {
    res.status(500).json({ detail: error.message });
  }
});

export default router;
