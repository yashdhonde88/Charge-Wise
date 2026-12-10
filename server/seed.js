import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { Station } from './models/index.js';

dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)) });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/evcharge';

async function seed() {
  await mongoose.connect(MONGODB_URI);
  const count = await Station.countDocuments();
  if (count === 0) {
    await Station.insertMany([
      { name: 'Central Energy Hub', latitude: 12.9716, longitude: 77.5946, connectors: 'CCS2, Type 2', charger_count: 6, occupied_count: 3, availability: 'available', availability_source: 'seeded sample data', operational: true },
      { name: 'Indiranagar Fast Charge', latitude: 12.9784, longitude: 77.6408, connectors: 'CCS2', charger_count: 4, occupied_count: 4, availability: 'occupied', availability_source: 'seeded sample data', operational: true },
      { name: 'South Park Charge', latitude: 12.9352, longitude: 77.6245, connectors: 'CCS2, CHAdeMO', charger_count: 5, occupied_count: 2, availability: 'available', availability_source: 'seeded sample data', operational: true },
      { name: 'Airport Road Station', latitude: 13.0358, longitude: 77.5970, connectors: 'CCS2', charger_count: 8, occupied_count: 2, availability: 'available', availability_source: 'seeded sample data', operational: true },
      { name: 'Unknown Status Station', latitude: 12.9900, longitude: 77.5600, connectors: 'CCS2', charger_count: 2, occupied_count: 0, availability: 'unknown', availability_source: 'seeded sample data', operational: true },
    ]);
    console.log('Seeded 5 stations');
  } else {
    console.log('Stations already exist:', count);
  }
  await mongoose.disconnect();
  process.exit(0);
}

seed().catch(e => { console.error(e.message); process.exit(1); });
