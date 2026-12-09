import express from 'express';
import { Station } from '../models/index.js';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const stations = await Station.find({}).sort({ name: 1 });
    res.json(stations.map((station) => ({
      id: station._id,
      name: station.name,
      latitude: station.latitude,
      longitude: station.longitude,
      connectors: station.connectors,
      charger_count: station.charger_count,
      occupied_count: station.occupied_count,
      availability: station.availability,
      availability_source: station.availability_source,
      updated_at: station.updated_at
    })));
  } catch (error) {
    res.status(500).json({ detail: 'Error fetching stations' });
  }
});

export default router;
