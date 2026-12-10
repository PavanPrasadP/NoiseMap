const express = require("express");
const reclaimProvider = require("../providers/reclaimChennai");

const router = express.Router();

router.get("/latest", async (req, res, next) => {
  try {
    const result = await reclaimProvider.getStations();
    const latest = result.stations.slice();
    latest.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    res.status(200).json({
      success: true,
      source: result.source,
      data: latest
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
