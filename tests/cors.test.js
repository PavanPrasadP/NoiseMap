const test = require("node:test");
const assert = require("node:assert/strict");

const frontendOrigin = "https://pavanprasadp.github.io";
process.env.FRONTEND_ORIGIN = frontendOrigin;

const app = require("../server");

test("CORS allows the configured GitHub Pages origin only", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const url = `http://127.0.0.1:${address.port}/`;
  const allowedResponse = await fetch(url, {
    headers: { Origin: frontendOrigin }
  });
  const rejectedResponse = await fetch(url, {
    headers: { Origin: "https://untrusted.example" }
  });

  assert.equal(allowedResponse.status, 200);
  assert.equal(allowedResponse.headers.get("access-control-allow-origin"), frontendOrigin);
  assert.equal(rejectedResponse.status, 200);
  assert.equal(rejectedResponse.headers.get("access-control-allow-origin"), null);
});
