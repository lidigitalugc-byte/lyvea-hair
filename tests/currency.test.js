const { test } = require("node:test");
const assert = require("node:assert/strict");
const core = require("../public/media/currency-core");
const { createCurrencyHandler } = require("../routes/currency");
const now = Date.now();
const rate = { base:"KES", currency:"USD", rate:0.01, updatedAt:new Date(now).toISOString() };
const response = () => ({statusCode:200,headers:{},set(key,value){this.headers[key]=value;return this;},status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;}});
test("country defaults are Kenya KSh, elsewhere USD, unknown KSh, with manual preference priority", () => {
  assert.equal(core.choose(null,"KE"),"KES");
  assert.equal(core.choose(null,"US"),"USD");
  assert.equal(core.choose(null,null),"KES");
  assert.equal(core.choose(null,"unknown"),"KES");
  assert.equal(core.choose("KES","US"),"KES");
  assert.equal(core.choose("USD","KE"),"USD");
});
test("rate validation refuses invalid, stale and future rates", () => {
  assert.equal(core.validRate(rate,now),true);
  for (const invalid of [{...rate,rate:0},{...rate,rate:NaN},{...rate,base:"USD"},{...rate,updatedAt:"invalid"},{...rate,updatedAt:new Date(now-73*3600000).toISOString()},{...rate,updatedAt:new Date(now+3600000).toISOString()}]) assert.equal(core.validRate(invalid,now),false);
});
test("all prices in prose convert accurately without altering canonical values", () => {
  assert.equal(core.convertText("KSh 10,320 · KSh 19,608",0.01),"US$103.20 · US$196.08");
  assert.equal(core.convertText("Deposit KSh 36,750; balance KSh 15,750",0.01),"Deposit US$367.50; balance US$157.50");
  assert.equal(core.convertText("12–20 inches · 70%",0.01),"12–20 inches · 70%");
});
test("rate endpoint caches requests and provides a dated KES/USD rate", async () => {
  let calls=0;
  const handler=createCurrencyHandler({now:()=>now,fetchRate:async()=>{calls++;return {ok:true,json:async()=>({result:"success",base_code:"KES",rates:{USD:0.01},time_last_update_unix:Math.floor(now/1000)})};}});
  const a=response(),b=response();
  await Promise.all([handler({},a),handler({},b)]);
  assert.equal(a.statusCode,200);assert.equal(a.body.rate,0.01);
  assert.equal(b.body.base,"KES");assert.equal(calls,1);
  assert.ok(Date.parse(a.body.updatedAt));
});
test("failed rates have a retry cooldown and explicit KSh fallback", async () => {
  let calls=0;
  const handler=createCurrencyHandler({now:()=>now,fetchRate:async()=>{calls++;throw new Error("offline");}});
  const a=response(),b=response();await handler({},a);await handler({},b);
  assert.equal(a.statusCode,503);assert.equal(b.statusCode,503);assert.equal(calls,1);
  assert.match(a.body.error,/KSh/);
});
test("invalid upstream rate is never exposed to customers", async () => {
  const handler=createCurrencyHandler({now:()=>now,fetchRate:async()=>({ok:true,json:async()=>({result:"success",base_code:"KES",rates:{USD:-3},time_last_update_unix:now/1000})})});
  const res=response();await handler({},res);assert.equal(res.statusCode,503);
});
