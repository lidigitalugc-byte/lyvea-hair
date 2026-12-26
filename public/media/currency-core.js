(function (root, factory) {
  const core = factory();
  if (typeof module === "object" && module.exports) module.exports = core;
  else root.LyveaCurrencyCore = core;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function choose(preference, country) {
    if (preference === "KES" || preference === "USD") return preference;
    return typeof country === "string" && /^[A-Z]{2}$/.test(country) && country !== "KE" ? "USD" : "KES";
  }
  function validRate(data, now = Date.now()) {
    const date = Date.parse(data?.updatedAt);
    return data?.base === "KES" && data?.currency === "USD" && Number.isFinite(data.rate) && data.rate > 0 &&
      Number.isFinite(date) && now - date < 72 * 60 * 60 * 1000 && date <= now + 300000;
  }
  function convertText(text, rate) {
    return text.replace(/KSh\s+(\d[\d,]*(?:\.\d{1,2})?)/g, (_, amount) =>
      "US$" + (Number(amount.replaceAll(",", "")) * rate).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  }
  return { choose, validRate, convertText };
});
