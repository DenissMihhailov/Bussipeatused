const { pool, t } = require("../db");


// Regions and stops endpoints

async function apiRegions(req, res) {
  try {
    const [rows] = await pool.query(`
      SELECT DISTINCT stop_area
      FROM ${t("stops")}
      WHERE stop_area IS NOT NULL AND stop_area <> ''
      ORDER BY stop_area
    `);

    res.json(rows.map(r => r.stop_area));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function apiStops(req, res) {
  try {
    const region = String(req.body?.region || "").trim();
    if (!region) return res.status(400).json({ error: "region is required" });

    const [rows] = await pool.query(
      `SELECT stop_id, stop_code, stop_name, stop_desc, stop_area, stop_lat, stop_lon
       FROM ${t("stops")}
       WHERE stop_area = ?
       ORDER BY stop_name`,
      [region]
    );

    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// Nearest stop endpoint

async function apiNearestStop(req, res) {
  try {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res.status(400).json({ error: "lat & lon are required" });
    }

    const [rows] = await pool.query(
      `SELECT
         stop_id, stop_code, stop_name, stop_desc, stop_area, stop_lat, stop_lon,
         (
           6371 * 2 * ASIN(
             SQRT(
               POWER(SIN(RADIANS(? - stop_lat) / 2), 2) +
               COS(RADIANS(stop_lat)) * COS(RADIANS(?)) *
               POWER(SIN(RADIANS(? - stop_lon) / 2), 2)
             )
           )
         ) AS distance_km
       FROM ${t("stops")}
       WHERE stop_lat IS NOT NULL AND stop_lon IS NOT NULL
       ORDER BY distance_km ASC
       LIMIT 1`,
      [lat, lat, lon]
    );

    res.json(rows[0] || null);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// Buses for stop endpoint

async function apiBuses(req, res) {
  try {
    const stopId = Number(req.body?.stopId);
    if (!Number.isFinite(stopId)) return res.status(400).json({ error: "stopId is required" });

    const [rows] = await pool.query(
      `SELECT DISTINCT r.route_short_name
       FROM ${t("stop_times")} st
       JOIN ${t("trips")} tr ON tr.trip_id = st.trip_id
       JOIN ${t("routes")} r ON r.route_id = tr.route_id
       WHERE st.stop_id = ?
         AND r.route_short_name IS NOT NULL
         AND r.route_short_name <> ''
       ORDER BY CAST(r.route_short_name AS UNSIGNED) ASC, r.route_short_name ASC`,
      [stopId]
    );

    res.json(rows.map(x => x.route_short_name));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// Time parsing helpers

function normalizeTimeStr(t) {
  const parts = String(t || "").split(":").map(x => Number(x));
  if (parts.length !== 3 || parts.some(x => !Number.isFinite(x))) return null;

  const [h, m, s] = parts;
  const total = h * 3600 + m * 60 + s;

  const dayOffset = total >= 86400 ? Math.floor(total / 86400) : 0;
  const sec = ((total % 86400) + 86400) % 86400;

  const hh = String(Math.floor(sec / 3600)).padStart(2, "0");
  const mm = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
  const ss2 = String(sec % 60).padStart(2, "0");

  return { time: `${hh}:${mm}:${ss2}`, dayOffset };
}

// Arrivals for stop and bus endpoint

async function apiArrivals(req, res) {
  try {
    const stopId = Number(req.body?.stopId);
    const routeShortName = String(req.body?.routeShortName || "").trim();
    if (!Number.isFinite(stopId)) return res.status(400).json({ error: "stopId is required" });
    if (!routeShortName) return res.status(400).json({ error: "routeShortName is required" });

    const [timeRows] = await pool.query(
      `SELECT DISTINCT st.arrival_time
       FROM ${t("stop_times")} st
       JOIN ${t("trips")} tr ON tr.trip_id = st.trip_id
       JOIN ${t("routes")} r ON r.route_id = tr.route_id
       WHERE st.stop_id = ?
         AND r.route_short_name = ?
         AND st.arrival_time IS NOT NULL
       ORDER BY TIME_TO_SEC(st.arrival_time) ASC
       LIMIT 600`,
      [stopId, routeShortName]
    );

    const raw = timeRows.map(x => x.arrival_time).filter(Boolean);
    const parsed = raw.map(normalizeTimeStr).filter(Boolean);

    const now = new Date();
    const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

    const today = [];
    const tomorrow = [];

    for (const p of parsed) {
      const sec =
        Number(p.time.slice(0, 2)) * 3600 +
        Number(p.time.slice(3, 5)) * 60 +
        Number(p.time.slice(6, 8));

      if (p.dayOffset > 0) {
        tomorrow.push({ time: p.time, dayOffset: p.dayOffset });
      } else if (sec >= nowSec) {
        today.push({ time: p.time, dayOffset: 0 });
      } else {
        tomorrow.push({ time: p.time, dayOffset: 1 });
      }
    }

    const pick = [];
    for (const x of today) {
      if (pick.length >= 5) break;
      pick.push(x);
    }
    for (const x of tomorrow) {
      if (pick.length >= 5) break;
      pick.push(x);
    }

    const [dirRows] = await pool.query(
      `SELECT DISTINCT tr.direction_code, tr.trip_headsign
       FROM ${t("stop_times")} st
       JOIN ${t("trips")} tr ON tr.trip_id = st.trip_id
       JOIN ${t("routes")} r ON r.route_id = tr.route_id
       WHERE st.stop_id = ?
         AND r.route_short_name = ?
       LIMIT 6`,
      [stopId, routeShortName]
    );

    res.json({
      stopId,
      routeShortName,
      arrivals: pick,
      directions: dirRows.map(x => ({
        direction_code: x.direction_code,
        trip_headsign: x.trip_headsign
      }))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = {
  apiRegions,
  apiStops,
  apiNearestStop,
  apiBuses,
  apiArrivals
};
