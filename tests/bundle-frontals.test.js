const { test, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
process.env.PAYSTACK_SECRET_KEY = "fake-key-not-valid-at-paystack";
process.env.SITE_URL = "https://shop.example";
const pricing = require("../public/media/pricing");
const checkout = require("../routes/checkout");
const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; });
const expected = {
  "hd-13x4-natural": [14448,15480,17286,19608,21930],
  "hd-13x4-blonde": [14448,16254,17802,19866,22962],
  "hd-13x6-natural": [17802,19608,21414,23736,26832],
  "hd-13x6-blonde": [17802,19866,21930,24252,27864],
  "tp-13x4-natural": [9546,10836,12642,14964,17286],
  "tp-13x4-blonde": [10578,12384,14190,16512,19350],
  "tp-13x6-natural": [11610,13158,15222,17802,21156],
  "tp-13x6-blonde": [12126,14190,16254,18318,21672],
};
function response() {
  return { statusCode:200, status(n){this.statusCode=n;return this;}, json(body){this.body=body;return this;} };
}
test("all frontal lengths match the chart and the confirmed blonde heading", () => {
  assert.deepEqual(pricing.frontalLengths,[12,14,16,18,20]);
  assert.equal(pricing.frontals.length,8);
  const browser = {};
  vm.runInNewContext(fs.readFileSync(require.resolve("../public/media/pricing"),"utf8"),browser);
  for (const [id, prices] of Object.entries(expected)) {
    pricing.frontalLengths.forEach((length,index) => {
      assert.equal(pricing.frontalPrice(id,length),prices[index]);
      assert.equal(browser.LyveaPricing.frontalPrice(id,length),prices[index]);
    });
  }
});
test("bundle textures retain colour/length prices without surcharges", () => {
  assert.deepEqual(pricing.bundleTextures,["Straight","Curly","Body Wave","Deep Wave","Kinky"]);
  for (const colour of [0,1]) for (const length of pricing.bundleLengths) {
    for (const texture of pricing.bundleTextures) {
      assert.equal(pricing.bundlePrice(colour,length,texture),pricing.bundlePrice(colour,length));
    }
  }
});
test("unknown frontal and texture options cannot be priced", () => {
  for (const [id,length] of [["unknown",18],["__proto__",18],["hd-13x4-natural",22],["hd-13x4-natural","18"]]) {
    assert.ok(Number.isNaN(pricing.frontalPrice(id,length)));
  }
  assert.ok(Number.isNaN(pricing.bundlePrice(0,18,"invalid")));
});
test("checkout recomputes mixed frontal/texture totals and records exact options", async () => {
  let sent;
  global.fetch = async (url,options) => {
    sent = JSON.parse(options.body);
    return {ok:true,json:async()=>({status:true,data:{authorization_url:"https://checkout.example/fake",reference:"fake"}})};
  };
  const res=response();
  await checkout({method:"POST",body:{customer:{email:"test@example.com"},items:[
    {k:"bundle",o:[0,18,"Curly"],q:2,p:1},
    {k:"bundle",o:[1,14,"Kinky"],q:1,p:1},
    {k:"frontal",o:["hd-13x6-blonde",20],q:2,p:1},
    {k:"frontal",o:["tp-13x4-natural",12],q:1,p:1},
  ]}},res);
  assert.equal(res.statusCode,200);
  assert.equal(sent.amount,(10320*2+7482+27864*2+9546)*100);
  assert.equal(sent.currency,"KES");
  assert.match(sent.metadata.items,/Curly Natural colour/);
  assert.match(sent.metadata.items,/Kinky 613 Blonde/);
  assert.match(sent.metadata.items,/HD 13×6 frontal 613 Blonde 20in x2/);
});
test("invalid selected options fail before contacting Paystack", async () => {
  global.fetch = async () => { throw new Error("Payment network must not be reached"); };
  for (const item of [
    {k:"frontal",o:["hd-13x6-blonde",42],q:1},
    {k:"frontal",o:["bad",18],q:1},
    {k:"bundle",o:[0,18,"bad"],q:1},
    {k:"bundle",o:[0,18,null],q:1},
  ]) {
    const res=response();
    await checkout({method:"POST",body:{customer:{email:"test@example.com"},items:[item]}},res);
    assert.equal(res.statusCode,400);
  }
});
