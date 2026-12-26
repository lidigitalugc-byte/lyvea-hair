const { test, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

// Never use the project's real payment credential or network in these tests.
process.env.PAYSTACK_SECRET_KEY = "fake-test-key-not-valid-at-paystack";
process.env.SITE_URL = "https://shop.example/";
const checkout = require("../routes/checkout");
const verify = require("../routes/verify");
const webhook = require("../routes/webhook");
const { PRICES } = require("../routes/_catalog");
const db = require("../db");
const originalFetch = global.fetch;
const originalQuery = db.query;

afterEach(() => {
  global.fetch = originalFetch;
  db.query = originalQuery;
});

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    end() { this.ended = true; return this; },
  };
}

function eventRequest(payload, pretty = false) {
  const rawBody = Buffer.from(JSON.stringify(payload, null, pretty ? 2 : undefined));
  return {
    method: "POST",
    body: payload,
    rawBody,
    headers: {
      "x-paystack-signature": crypto.createHmac("sha512", process.env.PAYSTACK_SECRET_KEY)
        .update(rawBody).digest("hex"),
    },
  };
}

function payment() {
  return {
    event: "charge.success",
    data: {
      reference: "LYTESTREFERENCE",
      status: "success",
      currency: "KES",
      amount: 123400,
      customer: { email: "test@example.com" },
      metadata: { name: "Test buyer", phone: "test", address: "test", items: "Test item" },
    },
  };
}

test("checkout calculates KES totals on the server and uses the configured callback", async () => {
  const [id, price] = Object.entries(PRICES)[0];
  let sent;
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.paystack.co/transaction/initialize");
    sent = JSON.parse(options.body);
    return { ok: true, json: async () => ({
      status: true,
      data: { authorization_url: "https://checkout.paystack.com/fake", reference: "fake" },
    }) };
  };
  const res = response();
  await checkout({ method: "POST", body: {
    items: [{ id, q: 2, p: 1 }],
    customer: { email: "test@example.com" },
  } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(sent.amount, Math.round(price * 2 * 100));
  assert.equal(sent.currency, "KES");
  assert.equal(sent.callback_url, "https://shop.example/");
  assert.equal(res.body.url, "https://checkout.paystack.com/fake");
});

test("empty checkout is rejected before contacting Paystack", async () => {
  global.fetch = async () => { throw new Error("Must not call Paystack"); };
  const res = response();
  await checkout({ method: "POST", body: {} }, res);
  assert.equal(res.statusCode, 400);
});

test("Paystack failure is returned rather than a broken redirect", async () => {
  global.fetch = async () => ({ ok: false, json: async () => ({ status: false, message: "Unavailable" }) });
  const res = response();
  await checkout({ method: "POST", body: {
    items: [{ id: Object.keys(PRICES)[0], q: 1 }],
    customer: { email: "test@example.com" },
  } }, res);
  assert.equal(res.statusCode, 502);
  assert.equal(res.body.error, "Unavailable");
});

test("verification only confirms a successful matching KES transaction", async () => {
  for (const [status, currency, reference, expected] of [
    ["success", "KES", "LYTEST", true],
    ["failed", "KES", "LYTEST", false],
    ["success", "USD", "LYTEST", false],
    ["success", "KES", "OTHER", false],
  ]) {
    global.fetch = async () => ({ ok: true, json: async () => ({
      status: true, data: { status, currency, reference },
    }) });
    const res = response();
    await verify({ query: { reference: "LYTEST" } }, res);
    assert.equal(res.body.paid, expected);
  }
});

test("webhook verifies original bytes, including whitespace, and saves parameterized order data", async () => {
  const calls = [];
  db.query = async (...args) => { calls.push(args); };
  const req = eventRequest(payment(), true);
  const res = response();
  await webhook(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(calls.length, 1);
  assert.match(calls[0][0], /ON CONFLICT \(reference\) DO UPDATE/);
  assert.equal(calls[0][1][0], "LYTESTREFERENCE");
  assert.equal(calls[0][1][6], 1234);
});

test("unsigned or tampered webhook never writes an order", async () => {
  db.query = async () => { throw new Error("Must not write"); };
  for (const signature of [undefined, "bad", "0".repeat(128)]) {
    const req = eventRequest(payment());
    req.headers["x-paystack-signature"] = signature;
    const res = response();
    await webhook(req, res);
    assert.equal(res.statusCode, 401);
  }
});

test("non-KES payment event is not stored as a KES order", async () => {
  const payload = payment();
  payload.data.currency = "USD";
  db.query = async () => { throw new Error("Must not write"); };
  const res = response();
  await webhook(eventRequest(payload), res);
  assert.equal(res.statusCode, 400);
});

test("database failure returns 500 so Paystack can retry", async () => {
  db.query = async () => { const error = new Error("Test failure"); error.code = "TEST_FAILURE"; throw error; };
  const res = response();
  await webhook(eventRequest(payment()), res);
  assert.equal(res.statusCode, 500);
});

test("non-payment event is acknowledged without creating an order", async () => {
  db.query = async () => { throw new Error("Must not write"); };
  const res = response();
  await webhook(eventRequest({ event: "customeridentification.success" }), res);
  assert.equal(res.statusCode, 200);
});

test("orders go to the previous Supabase project only while DATABASE_URL is missing", async () => {
  const saved = { ...process.env };
  const sent = [];
  let queries = 0;
  global.fetch = async (url, options) => { sent.push([url, JSON.parse(options.body)]); return { ok: sent.length === 1, status: 500 }; };
  db.query = async () => { queries++; return { rows: [] }; };
  try {
    delete process.env.DATABASE_URL;
    process.env.SUPABASE_URL = "https://db.example/";
    process.env.SUPABASE_SERVICE_KEY = "fake";
    const first = response(); await webhook(eventRequest(payment()), first);
    assert.equal(first.statusCode, 200);
    assert.equal(sent[0][0], "https://db.example/rest/v1/orders?on_conflict=reference");
    assert.equal(sent[0][1].reference, "LYTESTREFERENCE");
    assert.equal(sent[0][1].amount_kes, 1234);
    const failed = response(); await webhook(eventRequest(payment()), failed);
    assert.equal(failed.statusCode, 500);
    process.env.DATABASE_URL = "postgres://unused";
    const third = response(); await webhook(eventRequest(payment()), third);
    assert.equal(third.statusCode, 200);
    assert.equal(queries, 1); assert.equal(sent.length, 2);
  } finally {
    for (const key of ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_SERVICE_KEY"]) {
      if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key];
    }
  }
});
