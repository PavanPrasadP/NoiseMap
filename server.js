require("dotenv").config();

const express = require("express");
const cors = require("cors");
const reclaimProvider = require("./server/providers/reclaimChennai");
const healthRoute = require("./server/routes/health");
const stationsRoute = require("./server/routes/stations");
const readingsRoute = require("./server/routes/readings");
const dashboardRoute = require("./server/routes/dashboard");
const analyticsRoute = require("./server/routes/analytics");
const alertsRoute = require("./server/routes/alerts");
const path = require("path");

const app = express();
const port = Number(process.env.PORT || 3000);
const frontendOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:3000";

app.use(cors({
  origin: (origin, callback) => {
    callback(null, origin === frontendOrigin ? origin : false);
  }
}));
app.use(express.json());

app.use("/api", healthRoute);
app.use("/api/stations", stationsRoute);
app.use("/api/readings", readingsRoute);
app.use("/api/dashboard", dashboardRoute);
app.use("/api/analytics", analyticsRoute);
app.use("/api/alerts", alertsRoute);
app.use(express.static(path.join(__dirname, "public")));

app.get(["/", "/dashboard", "/map", "/analytics", "/stations", "/alerts", "/sources", "/about"], (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: "NOT_FOUND",
      message: "The requested API route does not exist"
    }
  });
});

app.use((error, req, res, next) => {
  console.error(error);
  const unavailable = /Reclaim Chennai|timed out|invalid JSON|Unexpected (stations|history)/i.test(error.message);
  res.status(unavailable ? 502 : 500).json({
    success: false,
    error: {
      code: unavailable ? "EXTERNAL_DATA_UNAVAILABLE" : "INTERNAL_SERVER_ERROR",
      message: unavailable
        ? `Real noise data is temporarily unavailable: ${error.message}`
        : "An unexpected server error occurred"
    }
  });
});

if (require.main === module) {
  app.listen(port, "0.0.0.0", () => {
    console.log(`NoiseMap API listening on 0.0.0.0:${port}`);
  });
}

module.exports = app;
