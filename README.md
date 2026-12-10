# ChargeWise

ChargeWise is an EV charging journey planner built with the MERN stack: MongoDB, Express, React, and Node.js. It estimates usable vehicle range, recommends reachable charging stations, shows demand estimates, supports account login, and records simulated booking requests.

## Project structure

```text
client/   React + Vite application
server/   Express API, Mongoose models, routes, and seed utilities
```

## Requirements

- Node.js 20 or newer and npm
- MongoDB running locally or a MongoDB Atlas connection string

## Setup

In one terminal, configure and start the API:

```powershell
cd server
Copy-Item .env.example .env
npm install
npm run seed
npm run dev
```

Set `MONGODB_URI` and a private `JWT_SECRET` in `server/.env`. Set `ADMIN_API_KEY` to a private registration key; admins need it only when creating an admin account. After that, they sign in with their email and password.

In another terminal, install and start the React app:

```powershell
cd client
Copy-Item .env.example .env
npm install
npm run dev
```

Open the Vite URL shown in the terminal, usually `http://localhost:5173`. The API listens on `http://localhost:8000`; its health endpoint is `/api/health`.

The root package also provides `npm run install-all`, `npm run server`, `npm run client`, and `npm run dev` to install or start the MERN applications together.

## Features

- Account registration and login with JWT authentication
- Battery range calculation with a safety reserve
- Station filtering by reachable range and availability-aware ranking
- Station map using OpenStreetMap tiles
- Hourly demand estimates based on station occupancy
- Simulated booking creation and cancellation
- Separate admin registration and login, with station management protected by admin JWTs

Station records created by the seed script are sample data. Booking requests are stored in MongoDB but do not reserve a real charging slot. Demand estimates are a simple occupancy-based baseline, not a live operational forecast.

## API routes

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `POST /api/admin/auth/register` (requires the configured admin registration key), `POST /api/admin/auth/login`
- `GET /api/stations`
- `POST /api/vehicle/range`
- `POST /api/recommendations`
- `GET /api/demand/forecast`
- `GET /api/bookings`, `POST /api/bookings`, `POST /api/bookings/:id/cancel`
- `POST /api/admin/stations`, `DELETE /api/admin/stations/:stationId` (admin login required)

## Seed data

Run `npm run seed` from `server`. The script adds a set of Bengaluru charging stations only when the database has no station records.

## Deployment (MongoDB Atlas + Render + Vercel)

1. **MongoDB Atlas (Database)**
   - Create a cluster and a database user under **Database Access**.
   - Under **Network Access**, allow access from Render (`0.0.0.0/0` or your Render egress IPs).
   - Copy your connection string and include a database name (for example `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/evcharge?retryWrites=true&w=majority`).

2. **Render (Backend API in `server/`)**
   - Deploy from your Git repo using [render.yaml](render.yaml) (or create a **Web Service** with **Root Directory** = `server`, **Build Command** = `npm install`, **Start Command** = `npm start`, **Health Check Path** = `/api/health`).
   - Set environment variables:
     - `NODE_ENV` = `production`
     - `MONGODB_URI` = your MongoDB Atlas URI
     - `JWT_SECRET` = strong random secret
     - `ADMIN_API_KEY` = private admin registration key
     - `FRONTEND_ORIGIN` = your Vercel URL (for example `https://your-app.vercel.app`; comma-separated if multiple, no trailing slash)
   - After deployment, optionally seed sample stations once from Render Shell with `npm run seed`.

3. **Vercel (Frontend in `client/`)**
   - Import the repo in Vercel and set **Root Directory** to `client` (uses [client/vercel.json](client/vercel.json) for Vite build and SPA routing).
   - Set environment variable:
     - `VITE_API_URL` = `https://<your-render-service>.onrender.com/api`
   - Deploy and copy the final `https://...vercel.app` URL into Render's `FRONTEND_ORIGIN` if you didn't have it beforehand.
