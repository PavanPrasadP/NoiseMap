const express = require("express");
const reclaimProvider = require("../providers/reclaimChennai");

const router = express.Router();

router.get("/noise", async (req, res, next) => {
  try {
    const hoursParam = Number.parseInt(req.query.hours, 10);
    const hours = Number.isInteger(hoursParam) && hoursParam >= 1 && hoursParam <= 2160
      ? hoursParam
      : 24;
    const [stations, history] = await Promise.all([
      reclaimProvider.getStations(),
      reclaimProvider.getHistory(hours)
    ]);

    res.json({
      success: true,
      source: "Reclaim Chennai",
      data: {
        hours,
        unit: history.unit,
        stations: stations.stations,
        readings: history.readings
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
