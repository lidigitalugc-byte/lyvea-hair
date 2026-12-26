const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
// Overwrite process-local settings before any test runs; never read a live key.
process.env.PAYSTACK_SECRET_KEY = "fake-key-not-valid-at-paystack";
process.env.SITE_URL = "https://shop.example";
const pricing = require("../public/media/pricing");
const catalog = require("../routes/_catalog");
const checkout = require("../routes/checkout");

const lengths = [14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42];
const natural = [7740, 8772, 10320, 11610, 12900, 15738, 17544, 18576, 19576, 20640, 23220, 25800, 28380, 32004, 34572];
const blonde = [7482, 9288, 10836, 11868, 13416, 16512, 18060, 18092, 20640, 21672, 22704, 24252, 27090, 29670, 31734];

test("every bundle variant matches the uploaded KSh chart exactly", () => {
  assert.deepEqual(pricing.bundleLengths, lengths);
  for (const [colour, expected] of [natural, blonde].entries()) {
    lengths.forEach((length, index) => {
      assert.equal(pricing.bundlePrice(colour, length), expected[index]);
      assert.equal(catalog.bundlePrice(colour, length), expected[index]);
      assert.equal(catalog.prePrice(["pb", colour, length]), Math.round(expected[index] * 0.7));
    });
  }
});

test("all five wigs preserve 24-inch prices and use existing length adjustments", () => {
  for (const [id, base] of Object.entries({ w1:64500, w2:62000, w3:64500, w4:67000, w5:62000 })) {
    assert.deepEqual(pricing.wigLengths(id), [16, 20, 24, 28]);
    for (const [length, adjustment] of [[16, -12000], [20, -7000], [24, 0], [28, 8000]]) {
      assert.equal(pricing.wigPrice(id, length), base + adjustment);
      assert.equal(catalog.stylePrice(id, length), base + adjustment);
    }
    assert.equal(catalog.PRICES[id], undefined, "a wig cannot be checked out without selecting a length");
  }
});

test("bob and preorder length prices are preserved", () => {
  for (const id of ["s2", "s6", "p6"]) {
    for (const [length, price] of [[10,45000], [12,47500], [14,50000]]) {
      assert.equal(pricing.wigPrice(id, length), price);
      if (id === "p6") assert.equal(catalog.prePrice([id, length]), Math.round(price * 0.7));
      else assert.equal(catalog.stylePrice(id, length), price);
    }
  }
  assert.equal(catalog.stylePrice("s3", 28), 75000);
  assert.equal(catalog.prePrice(["p4", 16]), 38500);
});

test("invalid colours, lengths and product IDs are rejected rather than priced", () => {
  for (const options of [[2,18], [-1,18], ["0",18], [0,10], [0,44], [0,15], [1,"18"]]) {
    assert.ok(Number.isNaN(pricing.bundlePrice(...options)));
  }
  for (const options of [["w1",18], ["w9",24], ["s2",24], ["__proto__",24], ["w1","24"]]) {
    assert.ok(Number.isNaN(pricing.wigPrice(...options)));
  }
  assert.ok(Number.isNaN(catalog.stylePrice("p1", 24)));
  assert.ok(Number.isNaN(catalog.prePrice(["w1",24])));
});

test("browser and server consume the same catalog", () => {
  const browser = {};
  vm.runInNewContext(fs.readFileSync(require.resolve("../public/media/pricing"), "utf8"), browser);
  for (const length of lengths) {
    for (const colour of [0,1]) {
      assert.equal(browser.LyveaPricing.bundlePrice(colour,length), pricing.bundlePrice(colour,length));
    }
  }
  assert.equal(browser.LyveaPricing.wigPrice("w2",16), 50000);
});

test("checkout charges selected lengths and bundle deposits, ignoring client price", async () => {
  const originalFetch = global.fetch;
  // Process-local dummy credential only. Never initialize a real live transaction.
  process.env.PAYSTACK_SECRET_KEY = "fake-key-not-valid-at-paystack";
  process.env.SITE_URL = "https://shop.example";
  let request;
  global.fetch = async (url, options) => {
    request = JSON.parse(options.body);
    return { ok:true, json:async()=>({status:true,data:{authorization_url:"https://checkout.paystack.com/fake",reference:"fake"}}) };
  };
  const res = { statusCode:200, status(n){this.statusCode=n;return this;}, json(body){this.body=body;return this;} };
  try {
    await checkout({ method:"POST", body:{
      items:[
        {k:"style",o:["w1",16],q:1,p:1},
        {k:"style",o:["w1",28],q:1,p:1},
        {k:"bundle",o:[1,42],q:2,p:1},
        {k:"pre",o:["pb",0,14],q:1,p:1},
      ],
      customer:{email:"test@example.com"},
    } }, res);
    assert.equal(res.statusCode,200);
    assert.equal(request.amount, (52500 + 72500 + 31734 * 2 + 5418) * 100);
    assert.match(request.metadata.items, /w1\/16in/);
    assert.match(request.metadata.items, /w1\/28in/);
  } finally {
    global.fetch=originalFetch;
  }
});
