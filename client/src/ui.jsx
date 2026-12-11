import React, {useEffect, useRef, useState} from 'react';
import {NavLink, Route, Routes, useLocation, useNavigate} from 'react-router-dom';
import axios from 'axios';
import {MapContainer, TileLayer, Marker, Popup, useMap} from 'react-leaflet';

const rawApiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api').trim().replace(/\/+$/, '');
const apiBaseUrl = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;
const api = axios.create({baseURL: apiBaseUrl});
const initialVehicle = {model:'My EV', battery_kwh:60, soc_percent:65, efficiency_km_per_kwh:6, reserve_km:15};
const authError = (err, fallback) =>
  err?.response?.data?.message ||
  err?.response?.data?.detail ||
  (!err?.response ? `Cannot reach API server (${api.defaults.baseURL}). Check that the backend is awake and Render FRONTEND_ORIGIN includes ${window.location.origin}.` : fallback);

const statusEmoji = (status) => {
  if (status === 'available') return '🟢';
  if (status === 'occupied') return '🟠';
  if (status === 'accepted') return '✅';
  if (status === 'rejected' || status === 'cancelled') return '❌';
  if (status === 'pending' || status === 'confirmed_simulated') return '⏳';
  return '⚪';
};

function Shell({children}) {
  const {pathname} = useLocation();
  const adminPage = pathname.startsWith('/admin');
  const links = adminPage
    ? [['/admin', '🛠️ Admin dashboard']]
    : [['/overview', '🏠 Overview'], ['/finder', '🧭 Find a station'], ['/bookings', '📅 My bookings']];

  return (
    <div className="shell">
      <aside>
        <div className="brand">⚡ ChargeWise<span>EV JOURNEY ASSISTANT</span></div>
        <nav>
          {links.map(([to, n]) => <NavLink end key={to} to={to}>{n}</NavLink>)}
        </nav>
        <div className="aside-note">
          🛡️ Safety-first charging recommendations<br/>
          <b>🔋 Seeded station availability</b>
        </div>
      </aside>
      <main>
        <header>
          <div className="header-title-wrap">
            <small>⚡ EV NETWORK INTELLIGENCE</small>
            <h1>Plan your next charge</h1>
            <div className="ev-track" aria-hidden="true">
              <span className="ev-road-line" />
              <span className="ev-mover">
                <svg className="ev-car-svg" viewBox="0 0 58 24" width="46" height="19" fill="none">
                  <defs>
                    <linearGradient id="evHeadBeam" x1="42" y1="12" x2="58" y2="12" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#63f2bd" stopOpacity="0.65"/>
                      <stop offset="100%" stopColor="#63f2bd" stopOpacity="0"/>
                    </linearGradient>
                  </defs>
                  <polygon className="ev-beam" points="42,10 58,6 58,18 42,14" fill="url(#evHeadBeam)"/>
                  <path d="M4 13.5 C4 10.8 6.5 9.2 10 8.7 L15.5 4 C17.5 2.4 20.5 2 25.5 2 C30 2 33 3.6 35.5 7.6 L39.5 8.6 C41.5 9.1 42.5 10.8 42.5 13.5 V16.5 C42.5 17.6 41.5 18.5 40 18.5 H6.5 C5 18.5 4 17.6 4 16.5 Z" fill="#102d29"/>
                  <path d="M16.2 4.6 C17.8 3.4 20.3 3 24.8 3 H25.4 V8.2 H13.8 Z" fill="#63f2bd"/>
                  <path d="M26.8 3 C29.8 3 31.8 4.2 33.8 8.2 H26.8 Z" fill="#63f2bd"/>
                  <rect x="10" y="12.5" width="27" height="1.8" rx="0.9" fill="#29c48b" opacity="0.9"/>
                  <rect x="40.5" y="10.8" width="2.4" height="3.2" rx="1" fill="#a8ffdf"/>
                  <g className="ev-wheel" style={{transformOrigin:'12.5px 18.5px'}}>
                    <circle cx="12.5" cy="18.5" r="3.6" fill="#0e8069" stroke="#ffffff" strokeWidth="1.2"/>
                    <line x1="12.5" y1="15.7" x2="12.5" y2="21.3" stroke="#d9f7ec" strokeWidth="1"/>
                    <line x1="9.7" y1="18.5" x2="15.3" y2="18.5" stroke="#d9f7ec" strokeWidth="1"/>
                  </g>
                  <g className="ev-wheel" style={{transformOrigin:'34.5px 18.5px'}}>
                    <circle cx="34.5" cy="18.5" r="3.6" fill="#0e8069" stroke="#ffffff" strokeWidth="1.2"/>
                    <line x1="34.5" y1="15.7" x2="34.5" y2="21.3" stroke="#d9f7ec" strokeWidth="1"/>
                    <line x1="31.7" y1="18.5" x2="37.3" y2="18.5" stroke="#d9f7ec" strokeWidth="1"/>
                  </g>
                </svg>
              </span>
              <span className="ev-charger-dot">⚡</span>
            </div>
          </div>
          <span className="pill"><i/> 🟢 Seeded stations</span>
        </header>
        {children}
      </main>
    </div>
  );
}

function Overview() {
  return (
    <div className="page">
      <section className="hero">
        <div>
          <span className="eyebrow">⚡ SMARTER JOURNEYS START HERE</span>
          <h2>Know where you can reach.<br/>Choose where to charge. 🔋</h2>
          <p>Estimate safe range, compare nearby charging options, understand connector speeds, and request a clearly labelled sample booking.</p>
          <NavLink className="button" to="/finder">🔍 Find charging stations <b>&rarr;</b></NavLink>
        </div>
        <div className="hero-media">
          <img src="/images/ev-hero.svg" alt="Electric vehicle charging at a ChargeWise smart station" />
        </div>
      </section>

      <div className="grid three">
        {[
          ['01', '🛡️ Safe range', 'Your safety reserve is subtracted before stations are considered reachable, helping prevent range anxiety.'],
          ['02', '📊 Demand context', 'Review occupancy-based demand estimates, estimated wait times, and freshness labels before you drive.'],
          ['03', '🔀 Flexible choices', 'Compare feasible backup stations ranked by distance, wait time, and charger availability.']
        ].map(x => (
          <article className="card feature" key={x[0]}>
            <small>{x[0]} / CHARGEWISE</small>
            <h3>{x[1]}</h3>
            <p>{x[2]}</p>
          </article>
        ))}
      </div>

      <section className="info-section">
        <div className="info-head">
          <span className="eyebrow">📚 EV CHARGING KNOWLEDGE BASE</span>
          <h2>🔌 Connectors, range &amp; smart charging tips</h2>
        </div>
        <div className="grid two info-grid">
          <article className="card info-card">
            <img className="info-img" src="/images/ev-connectors.svg" alt="Comparison of CCS2, Type 2, and CHAdeMO EV charging connectors" />
            <div className="info-body">
              <span className="eyebrow">🔌 CONNECTOR GUIDE</span>
              <h3>Match the right plug to your stop</h3>
              <div className="info-items">
                <div className="info-item">
                  <div className="info-item-head">
                    <b>⚡ CCS2</b>
                    <span className="info-badge fast">50–350 kW DC</span>
                  </div>
                  <p>High-speed highway &amp; hub charging.</p>
                  <small>⏱️ 20% to 80% in ~25–40 min</small>
                </div>
                <div className="info-item">
                  <div className="info-item-head">
                    <b>🔋 Type 2</b>
                    <span className="info-badge ac">7–22 kW AC</span>
                  </div>
                  <p>Standard charging at offices, malls &amp; parking hubs.</p>
                  <small>🅿️ Ideal for 2–4 hour stops</small>
                </div>
                <div className="info-item">
                  <div className="info-item-head">
                    <b>🔌 CHAdeMO</b>
                    <span className="info-badge legacy">Up to 50 kW DC</span>
                  </div>
                  <p>Fast charging plug used by select older EVs, so not every station has one.</p>
                  <small>🔎 Make sure the station supports CHAdeMO before you drive</small>
                </div>
              </div>
            </div>
          </article>

          <article className="card info-card">
            <img className="info-img" src="/images/ev-journey.svg" alt="EV safe range radius and recommended charging station route diagram" />
            <div className="info-body">
              <span className="eyebrow">🧭 RANGE &amp; BATTERY CARE</span>
              <h3>How ChargeWise protects your trip</h3>
              <div className="info-items">
                <div className="info-item">
                  <div className="info-item-head">
                    <b>🛡️ Keep a safety reserve</b>
                    <span className="info-badge fast">15–25 km buffer</span>
                  </div>
                  <p>Subtracted before filtering reachable stations.</p>
                  <small>🚦 Covers detours, traffic &amp; A/C load</small>
                </div>
                <div className="info-item">
                  <div className="info-item-head">
                    <b>📈 Fast-charge sweet spot</b>
                    <span className="info-badge ac">20% – 80% SOC</span>
                  </div>
                  <p>DC charging tapers above 80% to protect battery health.</p>
                  <small>⚡ Shorter top-ups save trip time</small>
                </div>
                <div className="info-item">
                  <div className="info-item-head">
                    <b>📏 Straight-line radius</b>
                    <span className="info-badge legacy">Haversine estimate</span>
                  </div>
                  <p>Distances measure direct air radius, not road turns.</p>
                  <small>🗺️ Leave extra margin in city traffic</small>
                </div>
              </div>
            </div>
          </article>
        </div>
      </section>

      <div className="notice">
        ℹ️ Availability shown here is seeded sample data, not a live operator feed. Bookings are simulated and do not reserve a real charger.
      </div>
    </div>
  );
}

function MapCenterSync({latitude, longitude}) {
  const map = useMap();
  const mounted = useRef(false);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      latitude >= -90 &&
      latitude <= 90 &&
      longitude >= -180 &&
      longitude <= 180
    ) {
      map.flyTo([latitude, longitude], Math.max(map.getZoom(), 13), { duration: 0.9 });
    }
  }, [map, latitude, longitude]);

  return null;
}

function Finder() {
  const [vehicle, setVehicle] = useState(initialVehicle);
  const [stations, setStations] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [booking, setBooking] = useState('');
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  const [origin, setOrigin] = useState({latitude:12.9716, longitude:77.5946});

  useEffect(() => {
    api.get('/stations')
      .then(r => setStations(r.data))
      .catch(() => setError('Could not load stations. Start backend and seed sample data.'));
  }, []);

  const change = e => setVehicle({
    ...vehicle,
    [e.target.name]: e.target.type === 'number' ? Number(e.target.value) : e.target.value
  });

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setLocationMessage('⚠️ Location is not available in this browser.');
      return;
    }
    setLocating(true);
    setLocationMessage('📡 Waiting for browser location permission...');
    navigator.geolocation.getCurrentPosition(
      ({coords}) => {
        setOrigin({latitude:coords.latitude, longitude:coords.longitude});
        setLocationMessage('✅ Current location added to the starting point.');
        setLocating(false);
      },
      err => {
        setLocationMessage(err.code === 1
          ? '⚠️ Location permission was denied. You can enter coordinates manually.'
          : err.message || '⚠️ Could not get your location.');
        setLocating(false);
      },
      {enableHighAccuracy:true, timeout:15000, maximumAge:60000}
    );
  }

  async function find(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setBooking('');
    try {
      const r = await api.post('/recommendations', {...vehicle, ...origin});
      setResult(r.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Recommendation service unavailable.');
    } finally {
      setBusy(false);
    }
  }

  async function book(s) {
    const token = localStorage.getItem('token');
    if (!token) {
      setError('🔐 Please log in with a user account before requesting a simulated booking.');
      return;
    }
    try {
      setError('');
      const r = await api.post(
        '/bookings',
        {
          station_id: s.station_id,
          arrival_time: new Date(Date.now() + s.travel_minutes * 60000).toISOString(),
          connector: s.connectors?.split(',')[0] || 'Unknown'
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setBooking(`🎟️ Simulated booking ${r.data.reference} created for ${s.name}. No real reservation was made.`);
    } catch (e) {
      setError(e.response?.data?.detail || 'Booking failed');
    }
  }

  const items = result?.candidates || [];

  return (
    <div className="page">
      <div className="intro">
        <div>
          <span className="eyebrow">🧭 JOURNEY PLANNER</span>
          <h2>⚡ Find a reachable charger</h2>
          <p>Enter your EV specs and starting coordinates. Coordinates default to central Bengaluru 📍.</p>
        </div>
      </div>

      <div className="planner">
        <form className="card form" onSubmit={find}>
          <h3>🚗 Vehicle &amp; starting point</h3>
          <label>🚘 Vehicle model<input name="model" value={vehicle.model} onChange={change}/></label>
          <div className="grid two">
            {[
              ['battery_kwh', '🔋 Battery capacity (kWh)', 300],
              ['soc_percent', '⚡ Battery charge (%)', 100],
              ['efficiency_km_per_kwh', '📏 Efficiency (km/kWh)', 10],
              ['reserve_km', '🛡️ Safety reserve (km)', 500]
            ].map(([name, label, max]) => (
              <label key={name}>
                {label}
                <input type="number" name={name} min="0" max={max} step="any" required value={vehicle[name]} onChange={change}/>
              </label>
            ))}
          </div>
          <div className="location-row">
            <button type="button" className="location-button" onClick={useCurrentLocation} disabled={locating}>
              {locating ? '📡 Getting location...' : '📍 Use my current location'}
            </button>
            <small>Allow location access in your browser when prompted.</small>
            {locationMessage && <small className="location-message">{locationMessage}</small>}
          </div>
          <div className="grid two">
            {[
              ['latitude', '🌐 Start latitude', -90, 90],
              ['longitude', '🌐 Start longitude', -180, 180]
            ].map(([name, label, min, max]) => (
              <label key={name}>
                {label}
                <input type="number" step="any" min={min} max={max} value={origin[name]} onChange={e => setOrigin({...origin, [name]:Number(e.target.value)})}/>
              </label>
            ))}
          </div>
          <button className="button" disabled={busy}>{busy ? '⏳ Checking safe options...' : '🔍 Recommend stations'}</button>
        </form>

        <div className="card map-wrap">
          <div className="map-title">
            <div>
              <small>🗺️ STATION MAP</small>
              <h3>📍 Nearby network</h3>
            </div>
            <span className="pill">🌍 OpenStreetMap</span>
          </div>
          <MapContainer
            center={[
              Number.isFinite(origin.latitude) ? origin.latitude : 12.9716,
              Number.isFinite(origin.longitude) ? origin.longitude : 77.5946
            ]}
            zoom={11}
            scrollWheelZoom
            className="map"
          >
            <MapCenterSync latitude={origin.latitude} longitude={origin.longitude} />
            <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
            {Number.isFinite(origin.latitude) && Number.isFinite(origin.longitude) && (
              <Marker position={[origin.latitude, origin.longitude]}>
                <Popup>📍 Your starting point</Popup>
              </Marker>
            )}
            {stations.map(s => (
              <Marker key={s.id} position={[s.latitude, s.longitude]}>
                <Popup><b>⚡ {s.name}</b><br/>{statusEmoji(s.availability)} {s.availability} · 🔌 {s.connectors}</Popup>
              </Marker>
            ))}
          </MapContainer>
          {!stations.length && <small className="map-foot">ℹ️ No stations loaded yet. Seed sample stations or add stations in Admin.</small>}
          <small className="map-foot">🌐 Map tiles need internet. Station list remains available if map tiles fail.</small>
        </div>
      </div>

      {error && <div className="alert">⚠️ {error}</div>}
      {booking && <div className="notice">{booking}</div>}

      {result && (
        <section className="results">
          <div className="result-head">
            <div>
              <span className="eyebrow">🔋 RANGE ESTIMATE · {result.usable_range_km} KM USABLE</span>
              <h2>✅ {result.feasible_count} safe candidate{result.feasible_count === 1 ? '' : 's'}</h2>
            </div>
            <span className="pill">🛡️ Safety reserve applied</span>
          </div>
          {result.warning && <div className="notice">⚠️ {result.warning}</div>}
          {items.length === 0 ? (
            <div className="card empty">🪫 No safe station is within range. Charge before travelling or update the starting point.</div>
          ) : items.map((s, i) => (
            <article key={s.station_id} className={`card station ${i === 0 ? 'recommended' : ''}`}>
              <div className="station-top">
                <div>
                  <span className="eyebrow">{result.recommended?.station_id === s.station_id ? '🏆 RECOMMENDED' : '⚡ SAFE ALTERNATIVE'}</span>
                  <h3>{s.name}</h3>
                </div>
                <span className={`status ${s.availability}`}>{statusEmoji(s.availability)} {s.availability}</span>
              </div>
              <div className="stats">
                <div><small>{s.distance_source === 'osrm-road' ? '🛣️ ROAD DISTANCE' : '📏 DISTANCE ESTIMATE*'}</small><b>{s.distance_km} km</b></div>
                <div><small>🚗 EST. DRIVE</small><b>{s.travel_minutes} min</b></div>
                <div><small>⏳ EST. WAIT</small><b>{s.estimated_wait_minutes} min</b></div>
                <div><small>📊 PREDICTED DEMAND</small><b>{s.predicted_demand_percent}%</b></div>
              </div>
              <div className="station-meta">
                <span><b>🔌 Connectors:</b> {s.connectors}</span>
                <span><b>📡 Availability source:</b> {s.availability_source === 'admin-managed' ? 'Station admin' : s.availability_source}</span>
              </div>
              <p className="station-explanation">💡 {s.explanation}</p>
              {s.availability === 'unknown' && <div className="warning">⚠️ Availability unknown: verify before travelling.</div>}
              <button className="button small" onClick={() => book(s)}>🎟️ Request simulated booking</button>
            </article>
          ))}
          <small className="muted">
            {result.routing_source === 'osrm-road'
              ? '🛣️ Distances and drive times come from OSRM road routing. Do not use this prototype for real travel safety decisions.'
              : '* OSRM road routing was unavailable for one or more stations, so straight-line estimates (45 km/h fallback) were used. Do not use this prototype for real travel safety decisions.'}
          </small>
        </section>
      )}
    </div>
  );
}

function Bookings() {
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');
  const token = localStorage.getItem('token');

  const load = () => {
    if (!token) return;
    api.get('/bookings', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => { setMsg(''); setRows(r.data); })
      .catch(e => setMsg(e.response?.data?.detail || 'Could not load bookings.'));
  };

  useEffect(() => { load(); }, []);

  async function cancel(id) {
    try {
      setMsg('');
      await api.post(`/bookings/${id}/cancel`, {}, { headers: { Authorization: `Bearer ${token}` } });
      load();
    } catch (e) {
      setMsg(e.response?.data?.detail || 'Could not cancel booking.');
    }
  }

  return (
    <div className="page">
      <div className="intro">
        <div>
          <span className="eyebrow">🎟️ SIMULATED RESERVATIONS</span>
          <h2>📅 My bookings</h2>
          <p>Requests are stored for tracking only. No real charging slot is reserved.</p>
        </div>
      </div>
      {msg && <div className="alert">⚠️ {msg}</div>}
      {!token ? (
        <div className="card empty">
          🔐 Please log in with your user account to view and manage your bookings.
          <div><NavLink className="button small" to="/login">🔑 Log in <b>&rarr;</b></NavLink></div>
        </div>
      ) : rows.length === 0 ? (
        <div className="card empty">📭 No booking requests yet. Use Find a station to create a simulated request.</div>
      ) : rows.map(b => (
        <article className="card booking" key={b.id}>
          <div>
            <span className="eyebrow">🔖 {b.reference}</span>
            <h3>⚡ {b.station_name}</h3>
            <p>🕒 {new Date(b.arrival_time).toLocaleString()} · 🔌 {b.connector}</p>
          </div>
          <div>
            <span className="status available">{statusEmoji(b.status)} {b.status}</span>
            {b.status !== 'cancelled' && (
              <button className="text-button" onClick={() => cancel(b.id)}>❌ Cancel request</button>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

function RoleSelect() {
  const [role, setRole] = useState('');
  return (
    <div className="page">
      <div className="intro role-page-intro">
        <div>
          <span className="eyebrow">⚡ WELCOME TO CHARGEWISE</span>
          <h2>Choose how you would like to continue</h2>
          <p>Select your account type to plan safe EV journeys or manage charging station hubs.</p>
        </div>
      </div>

      {!role ? (
        <div className="grid two role-grid">
          <button type="button" className="card role-card role-card-user" onClick={() => setRole('user')}>
            <div className="role-media">
              <img className="role-img" src="/images/role-user-ev.svg" alt="Electric car driving toward a reachable EV charging station" />
              <span className="role-badge">🚗 EV DRIVER</span>
            </div>
            <div className="role-body">
              <small>🧭 PLAN YOUR JOURNEY</small>
              <h3>🚗 Continue as a user</h3>
              <span className="role-cta">Choose driver account <b>&rarr;</b></span>
            </div>
          </button>

          <button type="button" className="card role-card role-card-admin" onClick={() => setRole('admin')}>
            <div className="role-media">
              <img className="role-img" src="/images/role-admin-station.svg" alt="EV charging station hub with multiple charger bays and live slot status" />
              <span className="role-badge">⚡ STATION ADMIN</span>
            </div>
            <div className="role-body">
              <small>🏢 NETWORK OPERATIONS</small>
              <h3>🛠️ Continue as an admin</h3>
              <span className="role-cta">Choose admin account <b>&rarr;</b></span>
            </div>
          </button>
        </div>
      ) : (
        <div className="card role-next">
          <div className="role-next-visual">
            <img
              className="role-next-img"
              src={role === 'user' ? '/images/role-user-ev.svg' : '/images/role-admin-station.svg'}
              alt={role === 'user' ? 'EV driver journey illustration' : 'EV charging station hub illustration'}
            />
            <div className="role-next-caption">
              <span className="eyebrow">{role === 'user' ? '🚗 EV DRIVER PORTAL' : '🏢 CHARGING HUB PORTAL'}</span>
              <h4>{role === 'user' ? 'Smart trip & range planning' : 'Station & slot operations console'}</h4>
              <p>
                {role === 'user'
                  ? 'Sign in or create an account to save sessions, view stations, and manage your simulated bookings.'
                  : 'Sign in with your station admin account or register using your organization’s admin registration key.'}
              </p>
            </div>
          </div>

          <div className="role-next-actions">
            <span className="eyebrow">{role === 'user' ? '🚗 USER ACCOUNT' : '🛠️ ADMIN ACCOUNT'}</span>
            <h3>Choose an option</h3>
            <p className="role-next-sub">
              {role === 'user'
                ? 'Ready to find your next reachable charger?'
                : 'Manage station chargers, slots, and incoming requests.'}
            </p>
            <div className="grid two">
              <NavLink className="button" to={role === 'user' ? '/login' : '/admin'}>🔑 Log in <b>&rarr;</b></NavLink>
              <NavLink className="button button-outline" to={role === 'user' ? '/register' : '/admin/register'}>📝 Register <b>&rarr;</b></NavLink>
            </div>
            <p><button type="button" className="text-button" onClick={() => setRole('')}>⬅️ Back to account type</button></p>
          </div>
        </div>
      )}
    </div>
  );
}

function Admin() {
  const {pathname} = useLocation();
  const [mode, setMode] = useState(pathname === '/admin/register' ? 'register' : 'login');
  useEffect(() => {
    setMode(pathname === '/admin/register' ? 'register' : 'login');
    setMsg('');
  }, [pathname]);
  const [admin, setAdmin] = useState(() => JSON.parse(localStorage.getItem('adminUser') || 'null'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [registrationKey, setRegistrationKey] = useState('');
  const [adminName, setAdminName] = useState('');
  const [name, setName] = useState('');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [chargerCount, setChargerCount] = useState(4);
  const [slotsToAdd, setSlotsToAdd] = useState(1);
  const [stations, setStations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [msg, setMsg] = useState('');

  const token = () => localStorage.getItem('adminToken');
  const headers = () => ({Authorization: `Bearer ${token()}`});

  async function refreshDashboard() {
    const r = await api.get('/admin/dashboard', {headers:headers()});
    setStations(r.data.stations);
    setBookings(r.data.bookings);
    setSelectedId(current => current || r.data.stations[0]?.id || '');
  }

  useEffect(() => {
    if (admin) {
      refreshDashboard().catch(e => setMsg(e.response?.data?.detail || 'Could not load station and booking data.'));
    }
  }, [admin]);

  async function authenticate(e) {
    e.preventDefault();
    setMsg('');
    try {
      const endpoint = mode === 'register' ? '/admin/auth/register' : '/admin/auth/login';
      const payload = mode === 'register' ? {name:adminName, email, password, registrationKey} : {email, password};
      const r = await api.post(endpoint, payload);
      localStorage.setItem('adminToken', r.data.token);
      localStorage.setItem('adminUser', JSON.stringify(r.data));
      setAdmin(r.data);
    } catch (e) {
      setMsg(authError(e, 'Admin authentication failed.'));
    }
  }

  async function add(e) {
    e.preventDefault();
    try {
      const r = await api.post('/admin/stations', {name, latitude:+lat, longitude:+lon, charger_count:Number(chargerCount)}, {headers:headers()});
      setMsg(`✅ Station ${r.data.name} added with ${chargerCount} slots.`);
      setName('');
      setLat('');
      setLon('');
      setChargerCount(4);
      const dashboard = await api.get('/admin/dashboard', {headers:headers()});
      setStations(dashboard.data.stations);
      setBookings(dashboard.data.bookings);
      setSelectedId(r.data.id);
    } catch (e) {
      setMsg(e.response?.data?.detail || 'Could not add station.');
    }
  }

  async function addSlots(e) {
    e.preventDefault();
    try {
      const r = await api.post(`/admin/stations/${selected.id}/slots`, {count:Number(slotsToAdd)}, {headers:headers()});
      setStations(rows => rows.map(station => station.id === selected.id ? {...station, ...r.data} : station));
      setMsg(`🔌 ${slotsToAdd} slot${Number(slotsToAdd) === 1 ? '' : 's'} added to ${selected.name}.`);
      setSlotsToAdd(1);
    } catch (e) {
      setMsg(e.response?.data?.detail || 'Could not add slots.');
    }
  }

  async function handleBooking(booking, action) {
    try {
      const r = await api.patch(`/admin/bookings/${booking.id}/${action}`, {}, {headers:headers()});
      await refreshDashboard();
      setMsg(action === 'accept' ? `✅ Request accepted. Slot ${r.data.slot_number} is now booked.` : '❌ Booking request rejected.');
    } catch (e) {
      setMsg(e.response?.data?.detail || 'Could not update booking request.');
    }
  }

  async function setSlotStatus(slot, status) {
    try {
      const r = await api.patch(`/admin/stations/${selected.id}/slots/${slot.number}`, {status}, {headers:headers()});
      setStations(rows => rows.map(station => station.id === selected.id ? {...station, ...r.data} : station));
      setMsg(`🔌 Slot ${slot.number} marked ${status}.`);
    } catch (e) {
      setMsg(e.response?.data?.detail || 'Could not update slot.');
    }
  }

  function logout() {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    setAdmin(null);
    setStations([]);
    setBookings([]);
    setMsg('');
  }

  const selected = stations.find(station => station.id === selectedId);
  const stationBookings = bookings.filter(booking => String(booking.station_id) === String(selectedId));

  return (
    <div className="page admin-page">
      <div className="intro">
        <div>
          <span className="eyebrow">🏢 NETWORK OPERATIONS</span>
          <h2>🛠️ Admin dashboard</h2>
          <p>Review station information, manage charger slots, and check incoming booking requests.</p>
        </div>
        {admin && <button className="text-button" onClick={logout}>🚪 Log out {admin.name}</button>}
      </div>

      {!admin ? (
        <div className="card auth-split">
          <div className="auth-visual">
            <img className="auth-img" src="/images/role-admin-station.svg" alt="EV charging station hub managed by station admins" />
            <span className="eyebrow">⚡ CHARGING HUB CONTROL</span>
            <h3>Operate your EV charging network</h3>
            <ul className="role-points">
              <li>🏗️ Register stations with GPS coordinates &amp; slot capacity</li>
              <li>🔌 Update individual charger slot availability in real time</li>
              <li>✅ Review, accept, or reject driver booking requests</li>
            </ul>
          </div>
          <form className="form auth-form" onSubmit={authenticate}>
            <h3>{mode === 'register' ? '📝 Create admin account' : '🔐 Admin login'}</h3>
            {mode === 'register' && (
              <>
                <label>👤 Name<input value={adminName} onChange={e => setAdminName(e.target.value)} required/></label>
                <label>🔑 Admin registration key<input type="password" value={registrationKey} onChange={e => setRegistrationKey(e.target.value)} required/></label>
              </>
            )}
            <label>📧 Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required/></label>
            <label>🔒 Password<input type="password" minLength="8" value={password} onChange={e => setPassword(e.target.value)} required/></label>
            {msg && <div className="alert">⚠️ {msg}</div>}
            <button className="button">{mode === 'register' ? '📝 Register as admin' : '🔑 Admin login'} <b>&rarr;</b></button>
            <p>
              <button type="button" className="text-button" onClick={() => { setMode(mode === 'register' ? 'login' : 'register'); setMsg(''); }}>
                {mode === 'register' ? 'Already registered? Log in' : 'Need an admin account? Register'}
              </button>
            </p>
          </form>
        </div>
      ) : (
        <>
          <div className="admin-station-picker">
            {stations.length ? stations.map(station => (
              <button key={station.id} className={`admin-station-tab ${station.id === selectedId ? 'active' : ''}`} onClick={() => setSelectedId(station.id)}>
                <b>⚡ {station.name}</b>
                <small>🔌 {station.occupied_count}/{station.charger_count} slots booked</small>
              </button>
            )) : (
              <div className="card empty">🏢 This admin account has no stations yet. Add a station below to start its dashboard.</div>
            )}
          </div>

          <div className="admin-workspace">
            <section className="admin-main-column">
              {selected ? (
                <>
                  <article className="card admin-station-info">
                    <div className="station-top">
                      <div>
                        <span className="eyebrow">📍 STATION DETAILS</span>
                        <h3>⚡ {selected.name}</h3>
                      </div>
                      <span className={`status ${selected.availability}`}>{statusEmoji(selected.availability)} {selected.availability}</span>
                    </div>
                    <div className="admin-facts">
                      <div><small>🌐 LATITUDE</small><b>{selected.latitude}</b></div>
                      <div><small>🌐 LONGITUDE</small><b>{selected.longitude}</b></div>
                      <div><small>🔌 CONNECTORS</small><b>{selected.connectors}</b></div>
                      <div><small>⚡ CHARGERS</small><b>{selected.charger_count}</b></div>
                      <div><small>🟢 AVAILABLE</small><b>{selected.charger_count - selected.occupied_count}</b></div>
                      <div><small>📡 DATA SOURCE</small><b>{selected.availability_source}</b></div>
                    </div>
                    <small className="muted">🕒 Updated {new Date(selected.updated_at).toLocaleString()}</small>
                  </article>

                  <section className="card admin-slots">
                    <div className="station-top">
                      <div>
                        <span className="eyebrow">🔌 SLOT HANDLING</span>
                        <h3>⚡ Charger slots</h3>
                      </div>
                      <span className="pill">🟠 {selected.occupied_count} booked · 🟢 {selected.charger_count - selected.occupied_count} available</span>
                    </div>
                    <p className="admin-help">Select a slot to switch it between booked and available.</p>
                    <div className="slot-grid">
                      {selected.slots.map(slot => {
                        const lockedByBooking = Boolean(
                          slot.booking_id &&
                          bookings.some(b => String(b.id) === String(slot.booking_id) && b.status === 'accepted')
                        );
                        return (
                          <button
                            key={slot.number}
                            className={`slot-card ${slot.status}`}
                            disabled={lockedByBooking}
                            onClick={() => setSlotStatus(slot, slot.status === 'booked' ? 'available' : 'booked')}
                          >
                            <b>🔌 Slot {slot.number}</b>
                            <span className={`status ${slot.status === 'booked' ? 'occupied' : 'available'}`}>
                              {lockedByBooking ? '🔒 reserved' : slot.status === 'booked' ? '🟠 booked' : '🟢 available'}
                            </span>
                            <small>
                              {lockedByBooking
                                ? 'Linked to accepted booking'
                                : `Click to mark ${slot.status === 'booked' ? 'available' : 'booked'}`}
                            </small>
                          </button>
                        );
                      })}
                    </div>
                    <form className="add-slots-form" onSubmit={addSlots}>
                      <label>➕ Add slots<input type="number" min="1" max="200" value={slotsToAdd} onChange={e => setSlotsToAdd(e.target.value)} required/></label>
                      <button className="button">➕ Add slots</button>
                    </form>
                  </section>
                </>
              ) : (
                <div className="card empty">📍 Choose a station to view its information and slots.</div>
              )}

              <details className="card form admin-add-station">
                <summary>➕ Add a station</summary>
                <form onSubmit={add}>
                  <label>⚡ Station name<input value={name} onChange={e => setName(e.target.value)} required/></label>
                  <div className="grid two">
                    <label>🌐 Latitude<input type="number" step="any" value={lat} onChange={e => setLat(e.target.value)} required/></label>
                    <label>🌐 Longitude<input type="number" step="any" value={lon} onChange={e => setLon(e.target.value)} required/></label>
                  </div>
                  <label>🔌 Number of slots<input type="number" min="1" max="500" value={chargerCount} onChange={e => setChargerCount(e.target.value)} required/></label>
                  <button className="button">➕ Add station</button>
                </form>
              </details>
            </section>

            <aside className="card admin-requests">
              <div className="station-top">
                <div>
                  <span className="eyebrow">📥 BOOKING INBOX</span>
                  <h3>{selected ? `Requests for ${selected.name}` : 'Booking requests'}</h3>
                </div>
                <span className="pill">{stationBookings.length} requests</span>
              </div>
              {stationBookings.length ? stationBookings.map(booking => {
                const pending = ['pending', 'confirmed_simulated'].includes(booking.status);
                return (
                  <article className="admin-request" key={booking.id}>
                    <div className="station-top">
                      <b>🔖 {booking.reference}</b>
                      <span className={`status ${booking.status === 'accepted' ? 'available' : booking.status === 'rejected' || booking.status === 'cancelled' ? 'unknown' : 'occupied'}`}>
                        {statusEmoji(booking.status)} {booking.status === 'confirmed_simulated' ? 'pending' : booking.status}
                      </span>
                    </div>
                    <p><b>🕒 Arrival:</b> {new Date(booking.arrival_time).toLocaleString()}</p>
                    <p><b>🔌 Connector:</b> {booking.connector}</p>
                    {booking.slot_number && <p><b>⚡ Assigned slot:</b> {booking.slot_number}</p>}
                    <small>📍 {booking.station_name}</small>
                    {pending && (
                      <div className="request-actions">
                        <button className="button small" onClick={() => handleBooking(booking, 'accept')}>✅ Accept and book slot</button>
                        <button className="text-button" onClick={() => handleBooking(booking, 'reject')}>❌ Reject</button>
                      </div>
                    )}
                  </article>
                );
              }) : (
                <div className="empty">📭 No booking requests for this station yet.</div>
              )}
            </aside>
          </div>
          {msg && <div className="notice">{msg}</div>}
        </>
      )}
    </div>
  );
}

export default function App() {
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const {pathname, key} = useLocation();
  const nav = useNavigate();
  const onRoleSelect = pathname === '/' || !['/overview', '/finder', '/bookings', '/admin', '/admin/register', '/login', '/register'].includes(pathname);

  return (
    <Shell>
      <div className="topbar-auth">
        {user ? (
          <span>👋 Hi {user.name} <button className="text-button" onClick={() => { localStorage.removeItem('token'); localStorage.removeItem('user'); location.reload(); }}>🚪 Logout</button></span>
        ) : onRoleSelect ? (
          <button
            type="button"
            className="topbar-account-btn topbar-back-btn"
            onClick={() => (key !== 'default' ? nav(-1) : nav('/overview'))}
          >
            <span className="topbar-back-arrow" aria-hidden="true">&larr;</span>
            <span className="topbar-logo" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none">
                <path d="M15 6L9 12L15 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
                <path className="topbar-bolt" d="M19 4L17 7.2H19L18.3 9.8L21 6.4H19L19 4Z" fill="#63f2bd"/>
              </svg>
            </span>
            <span>Back</span>
          </button>
        ) : (
          <NavLink className="topbar-account-btn" to="/">
            <span className="topbar-logo" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none">
                <circle cx="11" cy="8.5" r="3" stroke="currentColor" strokeWidth="1.9"/>
                <path d="M5 19c0-3.2 2.7-5.2 6-5.2s6 2 6 5.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"/>
                <path className="topbar-bolt" d="M19.2 3.2L16.8 6.8H19L18.2 9.8L21.2 6H19L19.2 3.2Z" fill="#63f2bd"/>
              </svg>
            </span>
            <span>Choose account type</span>
            <span className="topbar-arrow" aria-hidden="true">&rarr;</span>
          </NavLink>
        )}
      </div>
      <Routes>
        <Route path="/" element={<RoleSelect/>}/>
        <Route path="/overview" element={<Overview/>}/>
        <Route path="/finder" element={<Finder/>}/>
        <Route path="/bookings" element={<Bookings/>}/>
        <Route path="/admin" element={<Admin/>}/>
        <Route path="/admin/register" element={<Admin/>}/>
        <Route path="/login" element={<Login/>}/>
        <Route path="/register" element={<Register/>}/>
        <Route path="*" element={<RoleSelect/>}/>
      </Routes>
    </Shell>
  );
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const nav = useNavigate();

  const sub = async (e) => {
    e.preventDefault();
    try {
      const r = await api.post('/auth/login', {email, password});
      localStorage.setItem('token', r.data.token);
      localStorage.setItem('user', JSON.stringify(r.data));
      nav('/overview');
      location.reload();
    } catch (x) {
      setErr(authError(x, 'Login failed'));
    }
  };

  return (
    <div className='page'>
      <div className='card auth-split'>
        <div className='auth-visual'>
          <img className='auth-img' src='/images/role-user-ev.svg' alt='Electric vehicle driver planning a charging stop' />
          <span className='eyebrow'>🚗 DRIVER ACCOUNT</span>
          <h3>Welcome back to ChargeWise</h3>
          <ul className='role-points'>
            <li>🔋 Calculate safe usable range with reserve buffer</li>
            <li>🗺️ Discover nearby stations with demand context</li>
            <li>📅 Track your simulated charging requests</li>
          </ul>
        </div>
        <form className='form auth-form' onSubmit={sub}>
          <h3>🔐 Login</h3>
          <label>📧 Email<input type='email' value={email} onChange={e => setEmail(e.target.value)} required/></label>
          <label>🔒 Password<input type='password' value={password} onChange={e => setPassword(e.target.value)} required/></label>
          {err && <div className='alert'>⚠️ {err}</div>}
          <button className='button'>🔑 Login <b>&rarr;</b></button>
          <p><NavLink to='/register'>📝 Create Account</NavLink></p>
        </form>
      </div>
    </div>
  );
}

function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const nav = useNavigate();

  const sub = async (e) => {
    e.preventDefault();
    try {
      const r = await api.post('/auth/register', {name, email, password});
      localStorage.setItem('token', r.data.token);
      localStorage.setItem('user', JSON.stringify(r.data));
      nav('/overview');
      location.reload();
    } catch (x) {
      setErr(authError(x, 'Registration failed'));
    }
  };

  return (
    <div className='page'>
      <div className='card auth-split'>
        <div className='auth-visual'>
          <img className='auth-img' src='/images/role-user-ev.svg' alt='Electric vehicle driver planning a charging stop' />
          <span className='eyebrow'>🧭 NEW DRIVER ACCOUNT</span>
          <h3>Start planning smarter EV trips</h3>
          <ul className='role-points'>
            <li>🛡️ Safety-first range filtering before every drive</li>
            <li>🔌 Connector &amp; speed guidance built right in</li>
            <li>🎟️ Simulated station bookings in one place</li>
          </ul>
        </div>
        <form className='form auth-form' onSubmit={sub}>
          <h3>📝 Register</h3>
          <label>👤 Name<input value={name} onChange={e => setName(e.target.value)} required/></label>
          <label>📧 Email<input type='email' value={email} onChange={e => setEmail(e.target.value)} required/></label>
          <label>🔒 Password<input type='password' value={password} onChange={e => setPassword(e.target.value)} required/></label>
          {err && <div className='alert'>⚠️ {err}</div>}
          <button className='button'>📝 Register <b>&rarr;</b></button>
          <p><NavLink to='/login'>🔑 Login</NavLink></p>
        </form>
      </div>
    </div>
  );
}
