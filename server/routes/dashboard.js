const express = require("express");
const reclaimProvider = require("../providers/reclaimChennai");

const router = express.Router();

router.get("/", async (req, res, next) => {
  try {
    const [stationResult, history] = await Promise.all([
      reclaimProvider.getStations(),
      reclaimProvider.getHistory(24)
    ]);

    const stations = stationResult.stations;
    const latestValues = stations.map((station) => station.noise_level).filter(Number.isFinite);
    const average = latestValues.length
      ? latestValues.reduce((sum, value) => sum + value, 0) / latestValues.length
      : null;
    const highest = latestValues.length ? Math.max(...latestValues) : null;
    const latest = stations
      .slice()
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0] || null;

    res.json({
      success: true,
      source: "Reclaim Chennai",
      data: {
        total_stations: stations.length,
        available_stations: stations.filter((station) => station.status === "AVAILABLE").length,
        average_noise_level: average === null ? null : Number(average.toFixed(1)),
        highest_noise_level: highest,
        latest_reading: latest,
        high_noise_locations: stations.filter((station) => station.noise_level >= 70).length,
        high_noise_threshold: 70,
        last_update: latest?.timestamp || null,
        recent_activity: stations.slice(0, 8),
        history: history.readings
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
