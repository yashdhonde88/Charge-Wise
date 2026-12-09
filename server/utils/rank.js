export function usableRangeKm(batteryKwh, socPercent, efficiency, reserveKm) {
  if (batteryKwh <= 0 || socPercent < 0 || socPercent > 100 || efficiency <= 0 || reserveKm < 0) {
    throw new Error('Invalid vehicle range inputs');
  }
  return Math.max(0.0, batteryKwh * socPercent / 100 * efficiency - reserveKm);
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const r = 6371.0;
  const p1 = lat1 * Math.PI / 180;
  const p2 = lat2 * Math.PI / 180;
  const dp = (lat2 - lat1) * Math.PI / 180;
  const dl = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dp/2)**2 + Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2;
  return 2*r*Math.asin(Math.sqrt(a));
}

export function rankStations(stations, lat, lon, safeRange) {
  const candidates = [];
  const excluded = [];
  for (const station of stations) {
    const d = haversineKm(lat, lon, station.latitude, station.longitude);
    if (station.operational === false) {
      excluded.push({ station_id: station._id || station.id, reason: 'Station is not operational' });
      continue;
    }
    if (d > safeRange) {
      excluded.push({ station_id: station._id || station.id, reason: 'Outside safety range (' + d.toFixed(1) + ' km > ' + safeRange.toFixed(1) + ' km)' });
      continue;
    }
    const total = Math.max(station.charger_count || 1, 1);
    const occupied = Math.min(station.occupied_count || 0, total);
    const demand = Math.round(100 * occupied / total);
    const wait = Math.round((occupied / total) * 35);
    const available = station.availability === 'available' || (station.availability === 'occupied' && occupied < total);
    const score = d + wait * 0.25 + demand * 0.08 + (available ? 0 : 12);
    candidates.push({
      station_id: station._id || station.id,
      name: station.name,
      latitude: station.latitude,
      longitude: station.longitude,
      distance_km: Math.round(d * 100) / 100,
      travel_minutes: Math.round(d/45*60),
      connectors: station.connectors,
      availability: station.availability,
      availability_source: station.availability_source,
      availability_updated_at: station.updated_at,
      predicted_demand_percent: demand,
      estimated_wait_minutes: wait,
      reachable: true,
      score: Math.round(score * 100) / 100,
      explanation: 'Within safety range; ranking balances distance, estimated wait, and demand.'
    });
  }
  candidates.sort((a,b) => {
    if (a.availability !== b.availability) {
      if (a.availability === 'available') return -1;
      if (b.availability === 'available') return 1;
      if (a.availability === 'unknown') return -1;
      if (b.availability === 'unknown') return 1;
    }
    return a.score - b.score;
  });
  let recommended = candidates.find(x => x.availability === 'available');
  if (!recommended) recommended = candidates.find(x => x.availability === 'unknown');
  let warning = null;
  if (!recommended) warning = 'No safe suitable station could be identified. Increase search coverage or charge before travel.';
  if (recommended && recommended.availability === 'unknown') {
    warning = 'Availability is unknown; verify with the operator before travelling. This is a cautious candidate, not a confirmed open charger.';
  }
  return { recommended, candidates, excluded, warning, feasible_count: candidates.length };
}

