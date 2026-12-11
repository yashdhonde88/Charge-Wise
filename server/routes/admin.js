import express from 'express';
import jwt from 'jsonwebtoken';
import { Admin } from '../models/Admin.js';
import { Booking, Station } from '../models/index.js';

const router = express.Router();

const createToken = (admin) => jwt.sign({ id: admin._id, role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '30d' });

router.post('/auth/register', async (req, res) => {
  try {
    const { name, email, password, registrationKey } = req.body;
    const expectedKey = process.env.ADMIN_API_KEY;
    if (!expectedKey || registrationKey !== expectedKey) {
      return res.status(403).json({ message: 'A valid admin registration key is required' });
    }
    if (!name?.trim() || !email?.trim() || !password || password.length < 8) {
      return res.status(400).json({ message: 'Name, email, and a password of at least 8 characters are required' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (await Admin.findOne({ email: normalizedEmail })) {
      return res.status(409).json({ message: 'An admin account with this email already exists' });
    }
    const admin = await Admin.create({ name: name.trim(), email: normalizedEmail, password });
    res.status(201).json({ _id: admin._id, name: admin.name, email: admin.email, token: createToken(admin) });
  } catch (error) {
    res.status(500).json({ message: error.code === 11000 ? 'An admin account with this email already exists' : error.message });
  }
});

router.post('/auth/login', async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const admin = email && await Admin.findOne({ email });
    if (!admin || !await admin.matchPassword(req.body.password || '')) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    res.json({ _id: admin._id, name: admin.name, email: admin.email, token: createToken(admin) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

const requireAdmin = (req, res, next) => {
  try {
    const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return res.status(401).json({ detail: 'Admin login required' });
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.role !== 'admin') return res.status(403).json({ detail: 'Admin access required' });
    req.adminId = payload.id;
    next();
  } catch {
    return res.status(401).json({ detail: 'Admin login required' });
  }
};

const stationSlots = (station) => {
  if (station.slots?.length) return station.slots.map((slot) => ({ number: slot.number, status: slot.status, booking_id: slot.booking_id }));
  return Array.from({ length: station.charger_count }, (_, index) => ({
    number: index + 1,
    status: index < station.occupied_count ? 'booked' : 'available',
    booking_id: undefined
  }));
};

const findOwnedStation = (adminId, stationId) => Station.findOne({ _id: stationId, owner_admin_id: adminId });

router.get('/dashboard', requireAdmin, async (req, res) => {
  try {
    const [stations, bookings] = await Promise.all([
      Station.find({ owner_admin_id: req.adminId }).sort({ name: 1 }),
      (async () => {
        const stations = await Station.find({ owner_admin_id: req.adminId }).select('_id');
        return Booking.find({ station_id: { $in: stations.map((station) => station._id) } }).sort({ created_at: -1 }).populate('station_id', 'name');
      })()
    ]);
    res.json({
      stations: stations.map((station) => ({
        id: station._id,
        name: station.name,
        latitude: station.latitude,
        longitude: station.longitude,
        connectors: station.connectors,
        charger_count: station.charger_count,
        occupied_count: station.occupied_count,
        availability: station.availability,
        availability_source: station.availability_source,
        updated_at: station.updated_at,
        slots: stationSlots(station)
      })),
      bookings: bookings.map((booking) => ({
        id: booking._id,
        reference: booking.reference,
        station_id: booking.station_id?._id,
        station_name: booking.station_id?.name || 'Removed station',
        arrival_time: booking.arrival_time,
        connector: booking.connector,
        status: booking.status,
        slot_number: booking.slot_number
      }))
    });
  } catch {
    res.status(500).json({ detail: 'Could not load admin dashboard data' });
  }
});

router.patch('/bookings/:bookingId/accept', requireAdmin, async (req, res) => {
  let processingBookingId;
  try {
    const existingBooking = await Booking.findById(req.params.bookingId);
    if (!existingBooking) return res.status(404).json({ detail: 'Booking request not found' });
    if (!await findOwnedStation(req.adminId, existingBooking.station_id)) return res.status(404).json({ detail: 'Booking request not found' });
    const booking = await Booking.findOneAndUpdate(
      { _id: req.params.bookingId, status: { $in: ['pending', 'confirmed_simulated'] } },
      { $set: { status: 'processing' } },
      { new: true }
    );
    if (!booking) {
      return res.status(409).json({ detail: 'This request has already been handled' });
    }
    processingBookingId = booking._id;

    let station = await findOwnedStation(req.adminId, booking.station_id);
    if (!station) {
      await Booking.updateOne({ _id: booking._id, status: 'processing' }, { $set: { status: 'pending' } });
      return res.status(404).json({ detail: 'The requested station no longer exists' });
    }
    if (!station.slots?.length) {
      const initialSlots = stationSlots(station);
      await Station.updateOne({ _id: station._id, slots: { $size: 0 } }, { $set: { slots: initialSlots } });
    }

    const updatedStation = await Station.findOneAndUpdate(
      { _id: station._id, slots: { $elemMatch: { status: 'available' } } },
      {
        $set: { 'slots.$.status': 'booked', 'slots.$.booking_id': booking._id },
        $inc: { occupied_count: 1 }
      },
      { new: true }
    );
    if (!updatedStation) {
      await Booking.updateOne({ _id: booking._id, status: 'processing' }, { $set: { status: 'pending' } });
      return res.status(409).json({ detail: 'No available slots remain at this station' });
    }
    await Station.updateOne({ _id: updatedStation._id }, [{ $set: {
      availability: { $cond: [{ $gte: ['$occupied_count', '$charger_count'] }, 'occupied', 'available'] },
      availability_source: 'admin-managed',
      updated_at: new Date()
    } }]);

    const assignedSlot = updatedStation.slots.find((slot) => String(slot.booking_id) === String(booking._id));
    booking.status = 'accepted';
    booking.slot_number = assignedSlot.number;
    await booking.save();
    processingBookingId = undefined;
    res.json({ id: booking._id, status: booking.status, slot_number: booking.slot_number });
  } catch (error) {
    if (processingBookingId) {
      await Booking.updateOne({ _id: processingBookingId, status: 'processing' }, { $set: { status: 'pending' } });
    }
    res.status(400).json({ detail: error.message });
  }
});

router.patch('/bookings/:bookingId/reject', requireAdmin, async (req, res) => {
  try {
    const existingBooking = await Booking.findById(req.params.bookingId);
    if (!existingBooking || !await findOwnedStation(req.adminId, existingBooking.station_id)) return res.status(404).json({ detail: 'Booking request not found' });
    const booking = await Booking.findOneAndUpdate(
      { _id: req.params.bookingId, status: { $in: ['pending', 'confirmed_simulated'] } },
      { $set: { status: 'rejected' } },
      { new: true }
    );
    if (!booking) {
      return res.status(409).json({ detail: 'This request has already been handled' });
    }
    res.json({ id: booking._id, status: booking.status });
  } catch (error) {
    res.status(400).json({ detail: error.message });
  }
});

router.patch('/stations/:stationId/slots/:slotNumber', requireAdmin, async (req, res) => {
  try {
    const slotNumber = Number(req.params.slotNumber);
    const { status } = req.body;
    if (!Number.isInteger(slotNumber) || slotNumber < 1 || !['available', 'booked'].includes(status)) {
      return res.status(422).json({ detail: 'Provide a valid slot number and status (available or booked)' });
    }
    const station = await findOwnedStation(req.adminId, req.params.stationId);
    if (!station) return res.status(404).json({ detail: 'Station not found' });
    const slots = stationSlots(station);
    if (slotNumber > slots.length) return res.status(404).json({ detail: 'Slot not found' });
    const targetSlot = slots[slotNumber - 1];
    if (targetSlot.booking_id) {
      const linkedBooking = await Booking.findById(targetSlot.booking_id).select('status reference');
      if (linkedBooking && linkedBooking.status === 'accepted') {
        return res.status(409).json({
          detail: `Slot ${slotNumber} is reserved by accepted booking ${linkedBooking.reference}. Cancel that booking before modifying this slot.`
        });
      }
    }
    targetSlot.status = status;
    if (status === 'available') targetSlot.booking_id = undefined;
    station.slots = slots;
    station.occupied_count = slots.filter((slot) => slot.status === 'booked').length;
    station.availability = station.occupied_count >= station.charger_count ? 'occupied' : 'available';
    station.availability_source = 'admin-managed';
    station.updated_at = new Date();
    await station.save();
    res.json({ slots: stationSlots(station), occupied_count: station.occupied_count, availability: station.availability });
  } catch (error) {
    res.status(400).json({ detail: error.message });
  }
});

router.post('/stations/:stationId/slots', requireAdmin, async (req, res) => {
  try {
    const count = Number(req.body.count);
    if (!Number.isInteger(count) || count < 1 || count > 200) {
      return res.status(422).json({ detail: 'Add between 1 and 200 slots at a time' });
    }
    const station = await findOwnedStation(req.adminId, req.params.stationId);
    if (!station) return res.status(404).json({ detail: 'Station not found' });
    const slots = stationSlots(station);
    if (slots.length + count > 500) {
      return res.status(422).json({ detail: 'A station cannot have more than 500 slots' });
    }
    for (let index = 0; index < count; index += 1) {
      slots.push({ number: slots.length + 1, status: 'available' });
    }
    station.slots = slots;
    station.charger_count = slots.length;
    station.occupied_count = slots.filter((slot) => slot.status === 'booked').length;
    station.availability = 'available';
    station.availability_source = 'admin-managed';
    station.updated_at = new Date();
    await station.save();
    res.status(201).json({
      slots: stationSlots(station),
      charger_count: station.charger_count,
      occupied_count: station.occupied_count,
      availability: station.availability,
      availability_source: station.availability_source,
      updated_at: station.updated_at
    });
  } catch (error) {
    res.status(400).json({ detail: error.message });
  }
});

router.post('/stations', requireAdmin, async (req, res) => {
  try {
    const { name, latitude, longitude, connectors, charger_count, occupied_count, availability } = req.body;
    const lat = Number(latitude);
    const lon = Number(longitude);
    const chargerCount = Number(charger_count ?? 1);
    const occupiedCount = Number(occupied_count ?? 0);
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)
      || lat < -90 || lat > 90 || lon < -180 || lon > 180
      || !Number.isInteger(chargerCount) || chargerCount < 1 || chargerCount > 500
      || !Number.isInteger(occupiedCount) || occupiedCount < 0 || occupiedCount > chargerCount) {
      return res.status(422).json({ detail: 'Provide a name, valid coordinates, and between 1 and 500 charger slots' });
    }

    const station = await Station.create({
      owner_admin_id: req.adminId,
      name: String(name).trim(),
      latitude: lat,
      longitude: lon,
      connectors: String(connectors || 'Unknown'),
      charger_count: chargerCount,
      occupied_count: occupiedCount,
      slots: Array.from({ length: chargerCount }, (_, index) => ({
        number: index + 1,
        status: index < occupiedCount ? 'booked' : 'available'
      })),
      availability: String(availability || 'unknown'),
      availability_source: 'admin-managed'
    });
    res.status(201).json({ id: station._id, name: station.name });
  } catch (error) {
    res.status(400).json({ detail: error.message });
  }
});

router.delete('/stations/:stationId', requireAdmin, async (req, res) => {
  try {
    const station = await Station.findOneAndDelete({ _id: req.params.stationId, owner_admin_id: req.adminId });
    if (!station) return res.status(404).json({ detail: 'Station not found' });
    res.json({ deleted: req.params.stationId });
  } catch (error) {
    res.status(400).json({ detail: error.message });
  }
});

export default router;
