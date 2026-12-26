/* Public catalog prices in KSh. Shared by the storefront and trusted server calculator. */
(function (root, factory) {
  const catalog = factory();
  if (typeof module === "object" && module.exports) module.exports = catalog;
  else root.LyveaPricing = catalog;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  // Transcribed from the customer's supplied KSh bundle columns, without USD conversion.
  const bundleLengths = [14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42];
  const bundles = [
    { name: "Natural colour", prices: [7740, 8772, 10320, 11610, 12900, 15738, 17544, 18576, 19576, 20640, 23220, 25800, 28380, 32004, 34572], image: "/media/lyvea-natural-bundle.jpg" },
    { name: "613 Blonde", prices: [7482, 9288, 10836, 11868, 13416, 16512, 18060, 18092, 20640, 21672, 22704, 24252, 27090, 29670, 31734], image: "/media/lyvea-blonde-bundle.jpg" },
  ];
  const lengthAdjustments = { 16: -12000, 20: -7000, 24: 0, 28: 8000 };
  const bundleTextures = ["Straight", "Curly", "Body Wave", "Deep Wave", "Kinky"];
  const frontalLengths = [12, 14, 16, 18, 20];
  // Exact KSh values from the supplied frontal chart. The user confirmed that
  // the right-hand HD 13x6 table is 613 blonde despite its duplicate heading.
  const frontals = [
    { id: "hd-13x4-natural", lace: "HD", size: "13×4", colour: 0, prices: [14448,15480,17286,19608,21930] },
    { id: "hd-13x4-blonde", lace: "HD", size: "13×4", colour: 1, prices: [14448,16254,17802,19866,22962] },
    { id: "hd-13x6-natural", lace: "HD", size: "13×6", colour: 0, prices: [17802,19608,21414,23736,26832] },
    { id: "hd-13x6-blonde", lace: "HD", size: "13×6", colour: 1, prices: [17802,19866,21930,24252,27864] },
    { id: "tp-13x4-natural", lace: "TP", size: "13×4", colour: 0, prices: [9546,10836,12642,14964,17286] },
    { id: "tp-13x4-blonde", lace: "TP", size: "13×4", colour: 1, prices: [10578,12384,14190,16512,19350] },
    { id: "tp-13x6-natural", lace: "TP", size: "13×6", colour: 0, prices: [11610,13158,15222,17802,21156] },
    { id: "tp-13x6-blonde", lace: "TP", size: "13×6", colour: 1, prices: [12126,14190,16254,18318,21672] },
  ];
  const wigs = {
    w1: { base: 64500 }, w2: { base: 62000 }, w3: { base: 64500 },
    w4: { base: 67000 }, w5: { base: 62000 },
    s1: { base: 64500 }, s2: { table: { 10: 45000, 12: 47500, 14: 50000 } },
    s3: { base: 67000 }, s4: { base: 64500 }, s5: { base: 64500 },
    s6: { table: { 10: 45000, 12: 47500, 14: 50000 } },
    p1: { base: 64500 }, p2: { base: 64500 }, p3: { base: 64500 },
    p4: { base: 67000 }, p5: { base: 64500 },
    p6: { table: { 10: 45000, 12: 47500, 14: 50000 } },
    p7: { base: 64500 }, p8: { base: 64500 }, p9: { base: 64500 },
  };
  function bundlePrice(colour, length, texture = "Straight") {
    if (!bundleTextures.includes(texture)) return NaN;
    if (!Number.isInteger(colour) || !Number.isInteger(length)) return NaN;
    const variant = bundles[colour], index = bundleLengths.indexOf(length);
    return variant && index >= 0 ? variant.prices[index] : NaN;
  }
  function frontalPrice(id, length) {
    if (!Number.isInteger(length)) return NaN;
    const variant = frontals.find(item => item.id === id);
    const index = frontalLengths.indexOf(length);
    return variant && index >= 0 ? variant.prices[index] : NaN;
  }
  function wigPrice(id, length) {
    if (!Object.hasOwn(wigs, id) || !Number.isInteger(length)) return NaN;
    const wig = wigs[id];
    if (wig.table) return Object.hasOwn(wig.table, length) ? wig.table[length] : NaN;
    return Object.hasOwn(lengthAdjustments, length) ? wig.base + lengthAdjustments[length] : NaN;
  }
  function wigLengths(id) {
    const wig = Object.hasOwn(wigs, id) && wigs[id];
    return wig ? Object.keys(wig.table || lengthAdjustments).map(Number) : [];
  }
  return { bundles, bundleLengths, bundleTextures, bundlePrice, frontals, frontalLengths, frontalPrice, wigPrice, wigLengths };
});
