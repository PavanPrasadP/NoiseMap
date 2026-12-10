const express = require("express");
const reclaimProvider = require("../providers/reclaimChennai");

const router = express.Router();

router.get("/", async (req, res, next) => {
  try {
    const result = await reclaimProvider.getStations();
    res.status(200).json({
      success: true,
      source: result.source,
      data: result.stations
    });
  } catch (error) {
    next(error);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const result = await reclaimProvider.getStations();
    const station = result.stations.find((item) => item.station_id === req.params.id);
    if (!station) {
      return res.status(404).json({
        success: false,
        error: { code: "STATION_NOT_FOUND", message: "No noise station with that ID was found" }
      });
    }

    res.status(200).json({
      success: true,
      source: result.source,
      data: station
    });
  } catch (error) {
    next(error);
  }
});

router.get("/:id/readings", async (req, res, next) => {
  try {
    const hours = req.query.hours;
    if (hours !== undefined && (!/^\d+$/.test(hours) || Number(hours) < 1 || Number(hours) > 2160)) {
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_HOURS", message: "hours must be an integer from 1 to 2160" }
      });
    }

    const history = await reclaimProvider.getHistory(hours);
    const readings = history.readings.filter((reading) => reading.station_id === req.params.id);
    if (readings.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "NO_NOISE_READINGS", message: "No noise readings are available for this station" }
      });
    }

    res.status(200).json({
      success: true,
      source: history.source,
      data: readings
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
