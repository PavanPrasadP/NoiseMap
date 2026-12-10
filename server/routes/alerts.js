const express = require("express");
const reclaimProvider = require("../providers/reclaimChennai");

const router = express.Router();
let thresholds = { moderate: 40, high: 55, critical: 70 };

router.get("/", async (req, res, next) => {
  try {
    const result = await reclaimProvider.getStations();
    const alerts = result.stations
      .filter((station) => station.noise_level >= thresholds.high)
      .map((station) => ({
        alert_id: `NM-${station.station_id}-${station.timestamp}`,
        location: station.location,
        station: station.station_name,
        station_id: station.station_id,
        measured_noise: station.noise_level,
        threshold: station.noise_level >= thresholds.critical ? thresholds.critical : thresholds.high,
        severity: station.noise_level >= thresholds.critical ? "Critical" : "High",
        timestamp: station.timestamp,
        status: "Open",
        source: "Reclaim Chennai",
        data_classification: "REAL"
      }));

    res.json({
      success: true,
      source: "Reclaim Chennai",
      data: { thresholds, alerts }
    });
  } catch (error) {
    next(error);
  }
});

router.post("/thresholds", (req, res) => {
  const { moderate, high, critical } = req.body || {};
  const values = [moderate, high, critical];
  if (!values.every((value) => Number.isFinite(value) && value >= 0 && value <= 140) ||
      !(moderate < high && high < critical)) {
    return res.status(400).json({
      success: false,
      error: {
        code: "INVALID_THRESHOLDS",
        message: "Thresholds must be ordered moderate < high < critical and between 0 and 140 dB."
      }
    });
  }
  thresholds = { moderate, high, critical };
  res.json({ success: true, data: { thresholds } });
});

module.exports = router;
