const express = require("express");
const reclaimProvider = require("../providers/reclaimChennai");

const router = express.Router();

router.get("/health", async (req, res) => {
  let externalStatus = "UNAVAILABLE";
  let externalMessage = "Reclaim Chennai data source could not be reached";

  try {
    await reclaimProvider.getStations();
    externalStatus = "CONNECTED";
    externalMessage = "Reclaim Chennai stations endpoint is available";
  } catch (error) {
    externalMessage = error.message;
  }

  res.status(200).json({
    success: true,
    data: {
      status: "healthy",
      service: "NoiseMap API",
      timestamp: new Date().toISOString(),
      external_source: {
        name: "Reclaim Chennai",
        status: externalStatus,
        message: externalMessage
      }
    }
  });
});

module.exports = router;
