const STATIONS_URL = "https://pol.reclaimchennai.city/api/stations";
const HISTORY_URL = "https://pol.reclaimchennai.city/api/history";
const DEFAULT_TIMEOUT_MS = 25000;

async function fetchJson(url, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal
    });

    const text = await response.text();
    let body;

    try {
      body = JSON.parse(text);
    } catch {
      throw new Error("Reclaim Chennai returned invalid JSON");
    }

    if (!response.ok) {
      throw new Error(`Reclaim Chennai returned HTTP ${response.status}`);
    }

    return body;
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(`Reclaim Chennai timed out after ${timeoutMs} ms`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function classifyNoise(level) {
  if (!Number.isFinite(level)) return "UNAVAILABLE";
  if (level < 40) return "QUIET";
  if (level < 55) return "MODERATE";
  if (level < 70) return "HIGH";
  return "VERY_HIGH";
}

function validNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

async function getStations() {
  const timeoutMs = Number.parseInt(process.env.RECLAIM_TIMEOUT_MS, 10) || DEFAULT_TIMEOUT_MS;
  const payload = await fetchJson(STATIONS_URL, timeoutMs);
  if (!payload || !Array.isArray(payload.stations)) {
    throw new Error("Unexpected stations response: missing stations array");
  }

  const stations = payload.stations
    .filter((station) => validNumber(station.noise))
    .map((station) => ({
      station_id: station.uid,
      station_name: station.display_name || station.location_name || station.uid,
      location: station.location_name || station.display_name || "Unknown",
      latitude: validNumber(station.latitude) ? station.latitude : null,
      longitude: validNumber(station.longitude) ? station.longitude : null,
      source: "Reclaim Chennai",
      source_station_id: station.uid,
      unit: "dB",
      noise_level: station.noise,
      timestamp: station.station_updated_at || station.source_updated_at || station.scraped_at || null,
      classification: classifyNoise(station.noise),
      data_classification: "REAL",
      status: station.station_updated_at ? "AVAILABLE" : "UNAVAILABLE"
    }));

  return {
    source: "Reclaim Chennai",
    stations
  };
}

async function getHistory(hours = 24) {
  const safeHours = Math.min(2160, Math.max(1, Number.parseInt(hours, 10) || 24));
  const url = `${HISTORY_URL}?uid=all&metric=noise&hours=${safeHours}`;
  const timeoutMs = Number.parseInt(process.env.RECLAIM_TIMEOUT_MS, 10) || DEFAULT_TIMEOUT_MS;
  const [payload, stationResponse] = await Promise.all([
    fetchJson(url, timeoutMs),
    getStations()
  ]);

  if (!payload || !Array.isArray(payload.series) || payload.metric !== "noise") {
    throw new Error("Unexpected history response: missing noise series");
  }
  if (payload.unit !== "dB") {
    throw new Error(`Unexpected noise unit: ${payload.unit || "missing"}`);
  }

  const stationMap = new Map(
    stationResponse.stations.map((station) => [station.station_id, station])
  );

  const readings = [];
  for (const series of payload.series) {
    if (!series || !Array.isArray(series.points)) continue;
    const station = stationMap.get(series.uid);

    for (const point of series.points) {
      if (!Array.isArray(point) || point.length < 2) continue;
      const timestamp = point[0];
      const noiseLevel = point[1];
      if (!validNumber(noiseLevel) || typeof timestamp !== "string") continue;

      readings.push({
        station_id: series.uid,
        station_name: series.name || station?.station_name || series.uid,
        location: station?.location || series.name || "Unknown",
        latitude: station?.latitude ?? null,
        longitude: station?.longitude ?? null,
        source: "Reclaim Chennai",
        source_station_id: series.uid,
        unit: payload.unit,
        noise_level: noiseLevel,
        timestamp,
        classification: classifyNoise(noiseLevel),
        data_classification: "HISTORICAL"
      });
    }
  }

  readings.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  return {
    source: "Reclaim Chennai",
    unit: payload.unit,
    hours: payload.hours || safeHours,
    readings
  };
}

module.exports = {
  STATIONS_URL,
  HISTORY_URL,
  classifyNoise,
  getStations,
  getHistory
};
