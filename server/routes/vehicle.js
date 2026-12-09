import express from 'express';
import { usableRangeKm } from '../utils/rank.js';

const router = express.Router();

router.post('/range', (req, res) => {
  try {
    const { battery_kwh, soc_percent, efficiency_km_per_kwh, reserve_km } = req.body;
    const range = usableRangeKm(battery_kwh, soc_percent, efficiency_km_per_kwh, reserve_km);
    res.json({ usable_range_km: Math.round(range * 100) / 100 });
  } catch (err) {
    res.status(400).json({ detail: err.message });
  }
});

export default router;
