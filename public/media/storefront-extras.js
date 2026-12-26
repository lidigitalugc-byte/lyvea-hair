(() => {
  "use strict";
  const core = LyveaCurrencyCore;
  const preferenceKey = "lyvea-currency";
  let preference;
  try { preference = localStorage.getItem(preferenceKey); } catch {}
  let currency = "KES", rateData, unavailable = false;
  const originals = new WeakMap();
  const controls = document.createElement("div");
  controls.className = "currency-controls";
  controls.dataset.currencyFixed = "";
  controls.innerHTML = `<label>Currency <select aria-label="Display currency"><option value="KES">KSh</option><option value="USD">USD</option></select></label><span class="currency-status" role="status"></span>`;
  document.querySelector(".nav").appendChild(controls);
  const selector = controls.querySelector("select");
  const status = controls.querySelector(".currency-status");
  selector.querySelector('[value="USD"]').disabled = true;

  const footer = document.querySelector("footer .wrap") || document.querySelector("footer");
  const social = document.createElement("div");
  social.className = "social-links";
  social.setAttribute("aria-label", "Lyvea Hair social media");
  social.innerHTML = `<a href="https://www.tiktok.com/@lyvea.hair" target="_blank" rel="noopener noreferrer">TikTok</a><a href="https://www.instagram.com/lyveahair" target="_blank" rel="noopener noreferrer">Instagram</a><a href="https://www.facebook.com/share/1Df8rywceJ/?mibextid=wwXIfr" target="_blank" rel="noopener noreferrer">Facebook</a>`;
  footer?.appendChild(social);
  const currencyNote = document.createElement("p");
  currencyNote.className = "currency-note";
  currencyNote.dataset.currencyFixed = "";
  footer?.appendChild(currencyNote);

  function processText(node) {
    if (!node.parentElement || node.parentElement.closest("script,style,noscript,textarea,input,[data-currency-fixed]")) return;
    const previous = originals.get(node);
    const text = node.nodeValue;
    const original = previous && text === previous.rendered ? previous.original : text;
    if (!/KSh\s+\d/.test(original)) return;
    const rendered = currency === "USD" && rateData ? core.convertText(original, rateData.rate) : original;
    originals.set(node, { original, rendered });
    if (text !== rendered) node.nodeValue = rendered;
  }
  function processTree(root) {
    if (root.nodeType === Node.TEXT_NODE) return processText(root);
    if (root.nodeType !== Node.ELEMENT_NODE || root.matches("script,style,noscript,[data-currency-fixed]")) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) processText(node);
  }
  function checkoutNotice() {
    const checkout = document.getElementById("co");
    if (!checkout) return;
    let note = checkout.querySelector(".checkout-currency-note");
    if (!checkout.querySelector("form")) { note?.remove(); return; }
    if (!note) {
      note = document.createElement("p");
      note.className = "checkout-currency-note note";
      note.dataset.currencyFixed = "";
      checkout.prepend(note);
    }
    const total = cart.reduce((sum, item) => sum + item.p * item.q, 0);
    const message = `Paystack will charge KSh ${Math.round(total).toLocaleString("en-KE")}. USD amounts are estimates only.`;
    if (note.textContent !== message) note.textContent = message;
  }
  function updateNotes() {
    selector.value = currency;
    status.textContent = unavailable ? "USD unavailable" : currency === "USD" ? "Estimated USD" : "";
    currencyNote.replaceChildren();
    const explanation = document.createTextNode(unavailable
      ? "USD estimates are temporarily unavailable. All prices and checkout are in KSh."
      : rateData
        ? `USD prices are estimates. Checkout is charged in KSh. Rate updated ${new Date(rateData.updatedAt).toLocaleDateString("en-GB")}${rateData.stale ? " (cached)" : ""}. `
        : "Checkout is charged in KSh. Loading USD estimates…");
    currencyNote.append(explanation);
    if (rateData) {
      const source = document.createElement("a");
      source.href = "https://www.exchangerate-api.com";
      source.target = "_blank"; source.rel = "noopener noreferrer";
      source.textContent = "Rates by ExchangeRate-API";
      currencyNote.append(source);
    }
    const locationNote = document.createElement("span");
    locationNote.textContent = " Automatic currency selection uses country.is; you can change it above.";
    currencyNote.append(locationNote);
    checkoutNotice();
  }
  function apply(desired) {
    currency = desired === "USD" && rateData ? "USD" : "KES";
    document.documentElement.dataset.displayCurrency = currency;
    processTree(document.body);
    updateNotes();
  }
  selector.addEventListener("change", () => {
    preference = selector.value;
    try { localStorage.setItem(preferenceKey, preference); } catch {}
    apply(preference);
  });
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "characterData") processText(record.target);
      else for (const node of record.addedNodes) processTree(node);
    }
    checkoutNotice();
  }).observe(document.body, { subtree: true, childList: true, characterData: true });

  const countryRequest = preference === "KES" || preference === "USD" ? Promise.resolve(null)
    : fetch("https://api.country.is/", { signal: AbortSignal.timeout(2500), credentials: "omit", referrerPolicy: "no-referrer" })
      .then(response => response.ok ? response.json() : null)
      .then(data => /^[A-Z]{2}$/.test(data?.country) ? data.country : null).catch(() => null);
  const rateRequest = fetch("/api/currency", { signal: AbortSignal.timeout(5000) })
    .then(async response => {
      if (!response.ok) throw new Error("Rate unavailable");
      const data = await response.json();
      if (!core.validRate(data)) throw new Error("Rate invalid");
      return data;
    }).catch(() => null);
  apply("KES");
  Promise.all([countryRequest, rateRequest]).then(([country, data]) => {
    rateData = data;
    unavailable = !data;
    selector.querySelector('[value="USD"]').disabled = !data;
    apply(core.choose(preference, country));
  });
})();
