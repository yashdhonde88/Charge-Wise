import mongoose from 'mongoose';

const stationSchema = new mongoose.Schema({
  owner_admin_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', index: true },
  name: { type: String, required: true, index: true },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  connectors: { type: String, default: 'CCS2' },
  charger_count: { type: Number, default: 4 },
  occupied_count: { type: Number, default: 0 },
  slots: [{
    number: { type: Number, required: true },
    status: { type: String, enum: ['available', 'booked'], default: 'available' },
    booking_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' }
  }],
  operational: { type: Boolean, default: true },
  availability: { type: String, default: 'unknown' },
  availability_source: { type: String, default: 'seeded sample data' },
  updated_at: { type: Date, default: Date.now }
});

const bookingSchema = new mongoose.Schema({
  reference: { type: String, unique: true, index: true },
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  station_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Station', required: true },
  arrival_time: { type: Date, required: true },
  connector: { type: String, default: 'Unknown' },
  status: { type: String, default: 'pending' },
  slot_number: { type: Number },
  created_at: { type: Date, default: Date.now }
});

export const Station = mongoose.model('Station', stationSchema);
export const Booking = mongoose.model('Booking', bookingSchema);
