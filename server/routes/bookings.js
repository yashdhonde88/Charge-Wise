import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { Station, Booking } from '../models/index.js';

const router = express.Router();

router.post('/', async (req, res) => {
  try {
    const { station_id, arrival_time, connector } = req.body;
    const station = await Station.findById(station_id);
    if (!station) return res.status(404).json({ detail: 'Station not found' });
    if (!station.operational) return res.status(409).json({ detail: 'Station is not operational' });

    const booking = await Booking.create({
      reference: `CW-${uuidv4().replace(/-/g, '').slice(0, 8).toUpperCase()}`,
      station_id: station._id,
      arrival_time: new Date(arrival_time),
      connector: connector || 'Unknown',
      status: 'pending'
    });

    res.status(201).json({
      id: booking._id,
      reference: booking.reference,
      station_id: station._id,
      station_name: station.name,
      arrival_time: booking.arrival_time,
      connector: booking.connector,
      status: booking.status
    });
  } catch (error) {
    res.status(400).json({ detail: error.message });
  }
});

router.get('/', async (req, res) => {
  try {
    const bookings = await Booking.find({}).sort({ created_at: -1 }).populate('station_id', 'name');
    res.json(bookings.map((booking) => ({
      id: booking._id,
      reference: booking.reference,
      station_id: booking.station_id?._id,
      station_name: booking.station_id?.name || 'Removed station',
      arrival_time: booking.arrival_time,
      connector: booking.connector,
      status: booking.status
    })));
  } catch (error) {
    res.status(500).json({ detail: 'Error fetching bookings' });
  }
});

router.post('/:bookingId/cancel', async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.bookingId);
    if (!booking) return res.status(404).json({ detail: 'Booking not found' });
    if (booking.status === 'cancelled') return res.status(409).json({ detail: 'Booking is already cancelled' });
    const wasAccepted = booking.status === 'accepted';
    booking.status = 'cancelled';
    await booking.save();
    if (wasAccepted && booking.slot_number) {
      const station = await Station.findOneAndUpdate(
        {
          _id: booking.station_id,
          slots: { $elemMatch: { number: booking.slot_number, booking_id: booking._id, status: 'booked' } }
        },
        {
          $set: { 'slots.$.status': 'available', 'slots.$.booking_id': null },
          $inc: { occupied_count: -1 }
        },
        { new: true }
      );
      if (station) {
        await Station.updateOne({ _id: station._id }, [{ $set: {
          availability: { $cond: [{ $gte: ['$occupied_count', '$charger_count'] }, 'occupied', 'available'] },
          availability_source: 'admin-managed',
          updated_at: new Date()
        } }]);
      }
    }
    res.json({ id: booking._id, reference: booking.reference, status: booking.status });
  } catch (error) {
    res.status(400).json({ detail: error.message });
  }
});

export default router;
