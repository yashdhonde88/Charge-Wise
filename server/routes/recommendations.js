import express from 'express';
import { Station } from '../models/index.js';
import { usableRangeKm, fetchOsrmRoadMetrics, rankStations } from '../utils/rank.js';

const router = express.Router();

router.post('/', async (req, res) => {
  try {
    const { battery_kwh, soc_percent, efficiency_km_per_kwh, reserve_km, latitude, longitude } = req.body;
    const lat = Number(latitude);
    const lon = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return res.status(400).json({ detail: 'Valid latitude and longitude coordinates are required' });
    }
    const safe = usableRangeKm(Number(battery_kwh), Number(soc_percent), Number(efficiency_km_per_kwh), Number(reserve_km));
    const stations = await Station.find({});
    const roadMetrics = await fetchOsrmRoadMetrics(lat, lon, stations, safe);
    const result = rankStations(stations, lat, lon, safe, roadMetrics);
    result.usable_range_km = Math.round(safe * 100) / 100;
    res.json(result);
  } catch (err) {
    res.status(400).json({ detail: err.message });
  }
});

export default router;
