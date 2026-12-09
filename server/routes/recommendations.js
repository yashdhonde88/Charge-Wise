import express from 'express';
import { Station } from '../models/index.js';
import { usableRangeKm, rankStations } from '../utils/rank.js';

const router = express.Router();

router.post('/', async (req, res) => {
  try {
    const { battery_kwh, soc_percent, efficiency_km_per_kwh, reserve_km, latitude, longitude } = req.body;
    const safe = usableRangeKm(battery_kwh, soc_percent, efficiency_km_per_kwh, reserve_km);
    const stations = await Station.find({});
    const result = rankStations(stations, latitude, longitude, safe);
    result.usable_range_km = Math.round(safe * 100) / 100;
    res.json(result);
  } catch (err) {
    res.status(400).json({ detail: err.message });
  }
});

export default router;
