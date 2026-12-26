// Server-side prices. Keep in sync with the PRODUCTS list in public/index.html. Amounts are in KES.
const pricing = require("../public/media/pricing");
exports.PRICES = { h1:2500, h2:3500, h3:2000, h4:1500, h5:2500, h6:3000, h7:1000, h8:1200, h9:650, h10:4500, t1:45000 };
exports.CUSTOM = { base:30000, len:[0,5000,10000,17000,25000], tex:[0,2500,4000,5000], lace:[0,7500,13000,18000], den:[0,5000,10000,15000] };
exports.REVAMP = [4500, 7500, 9500, 14000, 11500];
exports.bundlePrice = pricing.bundlePrice;
exports.frontalPrice = pricing.frontalPrice;
exports.bundleTextures = pricing.bundleTextures;
exports.frontals = pricing.frontals;
exports.bundleColours = pricing.bundles.map(item => item.name);
exports.stylePrice = (id, length) => /^(w[1-5]|s[1-6])$/.test(id) ? pricing.wigPrice(id, length) : NaN;
// Pre-orders: the customer pays a 70% deposit of the full price.
exports.prePrice = (o) => {
  const total = o[0] === "pb" ? pricing.bundlePrice(o[1], o[2])
    : /^p[1-9]$/.test(o[0]) ? pricing.wigPrice(o[0], o[1]) : NaN;
  return Number.isFinite(total) ? Math.round(total * 0.7) : NaN;
};
