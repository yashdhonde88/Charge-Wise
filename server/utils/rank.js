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
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

export async function fetchOsrmRoadMetrics(lat, lon, stations, safeRange = Infinity) {
  const metrics = new Map();
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Array.isArray(stations) || stations.length === 0) {
    return metrics;
  }

  const eligible = stations.filter((station) =>
    station.operational !== false &&
    Number.isFinite(station.latitude) &&
    Number.isFinite(station.longitude) &&
    haversineKm(lat, lon, station.latitude, station.longitude) <= safeRange
  );
  if (eligible.length === 0) return metrics;

  const osrmBase = (process.env.OSRM_URL || 'https://router.project-osrm.org').replace(/\/+$/, '');
  const coords = [`${lon},${lat}`, ...eligible.map((s) => `${s.longitude},${s.latitude}`)].join(';');
  const destinations = eligible.map((_, idx) => idx + 1).join(';');
  const url = `${osrmBase}/table/v1/driving/${coords}?sources=0&destinations=${destinations}&annotations=distance,duration`;

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3500) });
    if (!response.ok) return metrics;
    const data = await response.json();
    const distances = data?.distances?.[0];
    const durations = data?.durations?.[0];
    if (data?.code !== 'Ok' || !Array.isArray(distances) || !Array.isArray(durations)) {
      return metrics;
    }

    eligible.forEach((station, idx) => {
      const meters = distances[idx];
      const seconds = durations[idx];
      if (Number.isFinite(meters) && Number.isFinite(seconds)) {
        metrics.set(String(station._id || station.id), {
          distance_km: meters / 1000,
          travel_minutes: Math.max(1, Math.round(seconds / 60)),
          distance_source: 'osrm-road'
        });
      }
    });
  } catch {
    // Fall back to straight-line Haversine estimates when OSRM is unreachable or times out.
  }

  return metrics;
}

export function rankStations(stations, lat, lon, safeRange, roadMetrics = new Map()) {
  const candidates = [];
  const excluded = [];
  for (const station of stations) {
    const idKey = String(station._id || station.id);
    const road = roadMetrics.get(idKey);
    const d = road ? road.distance_km : haversineKm(lat, lon, station.latitude, station.longitude);
    const travelMinutes = road ? road.travel_minutes : Math.round((d / 45) * 60);
    const distanceSource = road ? road.distance_source : 'haversine-estimate';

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
      travel_minutes: travelMinutes,
      distance_source: distanceSource,
      connectors: station.connectors,
      availability: station.availability,
      availability_source: station.availability_source,
      availability_updated_at: station.updated_at,
      predicted_demand_percent: demand,
      estimated_wait_minutes: wait,
      reachable: true,
      score: Math.round(score * 100) / 100,
      explanation: distanceSource === 'osrm-road'
        ? 'Within safety range; ranking balances OSRM road distance, estimated drive time, wait, and demand.'
        : 'Within safety range; ranking balances straight-line distance estimate, estimated wait, and demand.'
    });
  }
  candidates.sort((a, b) => {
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
  const hasRoad = candidates.some((c) => c.distance_source === 'osrm-road');
  const hasEstimate = candidates.some((c) => c.distance_source === 'haversine-estimate');
  const routing_source = hasRoad && hasEstimate ? 'mixed' : hasRoad ? 'osrm-road' : 'haversine-estimate';
  return { recommended, candidates, excluded, warning, feasible_count: candidates.length, routing_source };
}
