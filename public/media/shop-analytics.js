(() => {
  "use strict";
  function track(name, data = {}) {
    try {
      const pending = window.umami?.track(name, data);
      pending?.catch?.(() => {});
    } catch { /* Analytics must never block shopping. */ }
  }
  window.LyveaTrack = track;
  const route = () => (location.hash || "#home").slice(1);
  const view = () => track("collection_viewed", { collection:route() });
  window.addEventListener("hashchange", view);
  // The published tracker may be injected after storefront scripts.
  let attempts = 0;
  const ready = setInterval(() => {
    if (window.umami?.track) { clearInterval(ready); view(); }
    else if (++attempts >= 20) clearInterval(ready);
  }, 500);

  // Observe successful cart changes rather than just clicks on Add buttons.
  let previous = new Map(cart.map(item => [item.id,item.q]));
  const checkCart = () => {
    const next = new Map(cart.map(item => [item.id,item.q]));
    for (const item of cart) {
      const before = previous.get(item.id) || 0;
      if (item.q > before) track("add_to_cart", {
        product_id:item.k === "custom" || item.k === "revamp" ? item.k : item.id,
        category:item.k || "care", quantity:item.q-before,
        value_kes:item.p * (item.q-before), currency:"KES",
      });
      if (before > item.q) track("cart_quantity_reduced", {category:item.k || "care"});
    }
    for (const [id] of previous) if (!next.has(id)) track("cart_item_removed");
    previous = next;
  };
  new MutationObserver(checkCart).observe(document.getElementById("cnt"), {subtree:true,childList:true,characterData:true});
  document.addEventListener("click", event => {
    const target = event.target.closest("button,a");
    if (!target) return;
    if (target.id === "cartBtn") track("cart_opened");
    const link = target.closest("a[href]");
    if (link) {
      const href = link.getAttribute("href");
      if (/^https:\/\/wa\.me\//.test(href)) track("whatsapp_clicked", {location:route()});
      if (link.closest(".social-links")) track("social_link_clicked", {platform:link.textContent.trim()});
    }
  });
  document.addEventListener("change", event => {
    const target = event.target;
    if (target.matches('[aria-label="Display currency"]')) track("currency_changed", {currency:target.value});
    else if (target.closest("#bundles") && target.matches("select")) track("product_option_changed", {collection:"bundles"});
    else if (target.matches('[id^="sl_"],[id^="pl_"]')) track("product_option_changed", {collection:route(),length:Number(target.value)});
  });
  document.addEventListener("submit", event => {
    if (event.target.id === "coForm") track("checkout_started", {value_kes:cart.reduce((sum,item)=>sum+item.p*item.q,0),currency:"KES",items:cart.reduce((sum,item)=>sum+item.q,0)});
  }, true);
  // A confirmed payment is tracked only after the existing verification UI
  // reports success, and at most once per browser/payment reference.
  const paid = document.getElementById("paidMsg");
  if (paid) new MutationObserver(() => {
    if (!paid.textContent.startsWith("Payment received.")) return;
    const match = /Order ([A-Za-z0-9]+) is confirmed/.exec(paid.textContent);
    if (!match) return;
    try {
      const key = "lyvea-payment-tracked-" + match[1];
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key,"yes");
    } catch {}
    track("payment_confirmed", {currency:"KES"});
  }).observe(paid,{childList:true,subtree:true,characterData:true});
})();
