// Public display estimates only. Paystack/catalog amounts remain KES.
function createCurrencyHandler({ fetchRate = (...args) => fetch(...args), now = Date.now } = {}) {
  let cached, retryAfter = 0, pending;
  const maxAge = 72 * 60 * 60 * 1000;
  async function load() {
    const current = now();
    if (cached && current < cached.expires) return cached;
    if (current < retryAfter) {
      if (cached && current - cached.updatedAt < maxAge) return cached;
      throw new Error("Rate temporarily unavailable");
    }
    if (!pending) pending = (async () => {
      try {
        const response = await fetchRate("https://open.er-api.com/v6/latest/KES", { signal: AbortSignal.timeout(4000) });
        if (!response.ok) throw new Error("Rate request failed");
        const data = await response.json();
        const rate = data.rates?.USD, updatedAt = data.time_last_update_unix * 1000;
        if (data.result !== "success" || data.base_code !== "KES" || !Number.isFinite(rate) || rate <= 0 ||
          !Number.isFinite(updatedAt) || current - updatedAt > maxAge || updatedAt > current + 300000) throw new Error("Invalid rate");
        cached = { rate, updatedAt, expires: current + 6 * 60 * 60 * 1000 };
        return cached;
      } catch (error) {
        retryAfter = current + 30000;
        if (cached && current - cached.updatedAt < maxAge) return cached;
        throw error;
      } finally { pending = null; }
    })();
    return pending;
  }
  return async (req, res) => {
    try {
      const data = await load();
      res.set("Cache-Control", "public, max-age=300");
      res.json({ base: "KES", currency: "USD", rate: data.rate, updatedAt: new Date(data.updatedAt).toISOString(), stale: now() >= data.expires, source: "ExchangeRate-API" });
    } catch {
      res.set("Cache-Control", "no-store");
      res.status(503).json({ error: "USD estimates are unavailable. Prices are shown in KSh." });
    }
  };
}
module.exports = createCurrencyHandler();
module.exports.createCurrencyHandler = createCurrencyHandler;
