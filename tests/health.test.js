const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("../server");

test("GET /api/health returns a healthy API response", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/health`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.data.status, "healthy");
  assert.equal(body.data.service, "NoiseMap API");
  assert.ok(body.data.timestamp);
});

test("GET / returns the NoiseMap website", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/`);
  const body = await response.text();

  assert.equal(response.status, 200);
  assert.match(body, /<!doctype html>/i);
  assert.match(body, /NoiseMap/);
});

test("Reclaim stations live endpoint returns parseable real noise stations", { timeout: 30000 }, async () => {
  const provider = require("../server/providers/reclaimChennai");
  const result = await provider.getStations();

  assert.equal(result.source, "Reclaim Chennai");
  assert.ok(Array.isArray(result.stations));
  assert.ok(result.stations.length > 0, "expected at least one station with a noise reading");

  for (const station of result.stations) {
    assert.equal(station.unit, "dB");
    assert.equal(station.data_classification, "REAL");
    assert.ok(typeof station.station_id === "string");
  }
});

test("Reclaim history live endpoint returns ordered historical readings", { timeout: 30000 }, async () => {
  const provider = require("../server/providers/reclaimChennai");
  const result = await provider.getHistory(24);

  assert.equal(result.source, "Reclaim Chennai");
  assert.equal(result.unit, "dB");
  assert.ok(Array.isArray(result.readings));
  assert.ok(result.readings.length > 0, "expected at least one noise reading");

  for (let index = 1; index < result.readings.length; index += 1) {
    assert.ok(
      new Date(result.readings[index - 1].timestamp).getTime() <=
      new Date(result.readings[index].timestamp).getTime()
    );
  }
});
