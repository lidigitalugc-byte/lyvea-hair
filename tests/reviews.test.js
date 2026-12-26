const test = require("node:test");
const assert = require("node:assert/strict");
const { reviewInput, parsePage, sameOrigin, createReviewHandlers } = require("../routes/reviews");
const ID = "fffd4c75-02db-47b3-aefd-a4bb4cc314b9";
const body = { displayName: " Test shopper ", rating: 4, review: " My genuine customer feedback for Lyvea Hair. ", permission: true, submissionId: ID, website: "" };
function response() {
  return { statusCode: 200, headers: {}, set(key, value) { this.headers[key] = value; return this; },
    status(code) { this.statusCode = code; return this; }, json(value) { this.body = value; return this; } };
}

test("reviews require valid names, ratings, consent, content, honeypot and idempotency keys", () => {
  assert.deepEqual(reviewInput(body), { id: ID, displayName: "Test shopper", rating: 4, review: "My genuine customer feedback for Lyvea Hair." });
  for (const change of [
    { permission: false }, { permission: "true" }, { rating: "5" }, { rating: 0 }, { rating: 6 },
    { rating: 4.5 }, { displayName: "" }, { displayName: "x".repeat(61) }, { displayName: "N\nA" },
    { review: "too short" }, { review: "x".repeat(1001) }, { website: "spam.invalid" },
    { submissionId: "bad-id" }, { review: 123 },
  ]) assert.equal(reviewInput({ ...body, ...change }), null);
  assert.equal(reviewInput(null), null);
  assert.ok(reviewInput({ ...body, displayName: "<script>not executed</script>" }));
});

test("review pagination accepts bounded pages only", () => {
  assert.equal(parsePage({}), 1);
  assert.equal(parsePage({ page: "2" }), 2);
  for (const page of ["0", "-1", "1;DROP TABLE", "501", "1.1", ["1"], "Infinity"]) {
    assert.equal(parsePage({ page }), null);
  }
});

test("review mutations reject missing or foreign origins and non-JSON requests", () => {
  for (const origin of [undefined, "https://attacker.invalid"]) {
    const res = response(); let next = false;
    sameOrigin({ headers: { host: "shop.test" }, get: key => key === "origin" ? origin : undefined }, res, () => { next = true; });
    assert.equal(res.statusCode, 403); assert.equal(next, false);
  }
  let next = false; const res = response();
  sameOrigin({ headers: { host: "internal", "x-forwarded-host": "shop.test, internal" }, get: key => key === "origin" ? "https://shop.test" : undefined, is: () => true }, res, () => { next = true; });
  assert.equal(next, true);
  const wrongType = response();
  sameOrigin({ headers: { host: "shop.test" }, get: key => key === "origin" ? "https://shop.test" : undefined, is: () => false }, wrongType, () => {});
  assert.equal(wrongType.statusCode, 415);
});

test("new reviews are parameterized, idempotent and published at once regardless of client status", async () => {
  let call;
  const handlers = createReviewHandlers({ query: async (...args) => { call = args; return { rows: [] }; } });
  const res = response();
  await handlers.submit({ body: { ...body, status: "rejected" } }, res);
  assert.equal(res.statusCode, 202);
  assert.match(call[0], /'approved', now\(\), now\(\)/);
  assert.match(call[0], /ON CONFLICT \(id\) DO NOTHING/);
  assert.deepEqual(call[1], [ID, "Test shopper", 4, "My genuine customer feedback for Lyvea Hair."]);
  assert.doesNotMatch(call[0], /genuine customer/);
  assert.equal(res.body.id, undefined);
});

test("invalid reviews never write to storage and storage errors are explicit", async () => {
  let calls = 0;
  const handlers = createReviewHandlers({ query: async () => { calls++; throw new Error("DB_FAILURE"); } });
  const invalid = response(); await handlers.submit({ body: { ...body, permission: false } }, invalid);
  assert.equal(invalid.statusCode, 400); assert.equal(calls, 0);
  const failure = response(); await handlers.submit({ body }, failure);
  assert.equal(failure.statusCode, 503);
});

test("public reviews and rating statistics select approved rows only without private fields", async () => {
  const queries = [];
  const handlers = createReviewHandlers({ query: async (sql, params) => {
    queries.push([sql, params]);
    return { rows: sql.includes("avg(") ? [{ count: 1, average: 4 }] : [{ id: ID, rating: 4 }] };
  } });
  const res = response(); await handlers.list({ query: {} }, res);
  assert.equal(res.body.summary.count, 1); assert.equal(res.body.hasMore, false);
  assert.ok(queries.every(([sql]) => sql.includes("WHERE status = 'approved'")));
  assert.ok(queries.every(([sql]) => !/moderated_by|consent_at/.test(sql)));
  assert.equal(res.headers["Cache-Control"], "no-store");
});
