/* Bundle and frontal options. Canonical prices stay in KSh for checkout. */
(() => {
  "use strict";
  const section = document.getElementById("bundles");
  const grid = document.getElementById("bgrid");
  if (!section || !grid) return;
  const pricing = LyveaPricing;
  section.querySelector(".eyebrow").textContent = "Bundles & frontals";
  section.querySelector(".sub").textContent = "Straight, Curly, Body Wave, Deep Wave and Kinky bundles in natural colour or 613 blonde. Complete your look with a 13×4 or 13×6 frontal.";
  const options = (values, selected) => values.map(value =>
    `<option value="${value}"${value === selected ? " selected" : ""}>${typeof value === "number" ? value + " inches" : value}</option>`).join("");
  grid.innerHTML = pricing.bundles.map((bundle, colour) => `
    <article class="card" data-bundle-colour="${colour}">
      <img src="${bundle.image}" alt="${bundle.name} bundle colour illustration; texture varies by selection" loading="lazy" style="aspect-ratio:1/1">
      <div class="b">
        <h3>${bundle.name} bundles</h3>
        <p>Choose your texture and length. Priced per bundle.</p>
        <label class="bsel">Texture<select data-option="texture" aria-label="${bundle.name} bundle texture">${options(pricing.bundleTextures, "Straight")}</select></label>
        <label class="bsel">Length<select id="bl${colour}" data-option="length" aria-label="${bundle.name} bundle length">${options(pricing.bundleLengths, 18)}</select></label>
        <div class="f"><span id="bp${colour}" class="price" aria-live="polite"></span><button type="button" data-add-bundle>Add to cart</button></div>
      </div>
    </article>`).join("");

  const frontalSection = document.createElement("div");
  frontalSection.className = "frontal-shop";
  frontalSection.innerHTML = `
    <div class="frontal-intro"><p class="eyebrow">Complete your look</p><h3>Lace frontals</h3><p>HD or TP lace · 13×4 or 13×6 · 12–20 inches.</p><figure class="frontal-product-photo"><img src="/media/lyvea-natural-frontal.jpg" alt="Illustrative natural-colour lace frontal product photo" width="900" height="900" loading="lazy"><figcaption class="note">Colour reference. Lace size and length follow your selection.</figcaption></figure><p class="note">Frontals are sold separately from bundles. Prices follow the supplied frontal price list.</p></div>
    <article class="card frontal-card"><div class="b">
      <label class="bsel">Lace type<select data-frontal="lace"><option>HD</option><option>TP</option></select></label>
      <label class="bsel">Lace size<select data-frontal="size"><option value="13x4">13×4</option><option value="13x6">13×6</option></select></label>
      <label class="bsel">Colour<select data-frontal="colour"><option value="natural">Natural colour</option><option value="blonde">613 Blonde</option></select></label>
      <label class="bsel">Length<select data-frontal="length">${options(pricing.frontalLengths, 18)}</select></label>
      <div class="frontal-summary" aria-live="polite"></div>
      <div class="f"><span class="price" aria-live="polite"></span><button type="button" data-add-frontal>Add frontal</button></div>
    </div></article>`;
  grid.after(frontalSection);

  function putInCart(item) {
    const existing = cart.find(entry => entry.id === item.id);
    if (existing) existing.q++;
    else cart.push({ ...item, q: 1 });
    toast("Added to cart");
    draw();
    openCart();
  }
  grid.querySelectorAll("[data-bundle-colour]").forEach(card => {
    const colour = Number(card.dataset.bundleColour);
    const read = () => ({
      length: Number(card.querySelector('[data-option="length"]').value),
      texture: card.querySelector('[data-option="texture"]').value,
    });
    const update = () => {
      const { length, texture } = read();
      card.querySelector(".price").textContent = m(pricing.bundlePrice(colour, length, texture));
    };
    card.addEventListener("change", update);
    card.querySelector("[data-add-bundle]").addEventListener("click", () => {
      const { length, texture } = read();
      const price = pricing.bundlePrice(colour, length, texture);
      if (!Number.isFinite(price)) return;
      putInCart({
        id: `b${colour}_${length}_${texture.replaceAll(" ", "-").toLowerCase()}`,
        k: "bundle", o: [colour, length, texture],
        n: `${pricing.bundles[colour].name} ${texture} bundle ${length}″`, p: price,
      });
    });
    update();
  });
  const readFrontal = () => {
    const value = key => frontalSection.querySelector(`[data-frontal="${key}"]`).value;
    const id = `${value("lace").toLowerCase()}-${value("size")}-${value("colour")}`;
    const variant = pricing.frontals.find(item => item.id === id);
    const length = Number(value("length"));
    return { id, length, price: pricing.frontalPrice(id, length), name: `${variant.lace} ${variant.size} ${pricing.bundles[variant.colour].name} frontal ${length}″` };
  };
  const updateFrontal = () => {
    const selected = readFrontal();
    frontalSection.querySelector(".price").textContent = m(selected.price);
    frontalSection.querySelector(".frontal-summary").textContent = selected.name;
    const colour = frontalSection.querySelector('[data-frontal="colour"]').value;
    const photo = frontalSection.querySelector(".frontal-product-photo img");
    photo.src = `/media/lyvea-${colour}-frontal.jpg`;
    photo.alt = `Illustrative ${colour === "blonde" ? "613 blonde" : "natural-colour"} lace frontal product photo`;
  };
  frontalSection.addEventListener("change", updateFrontal);
  frontalSection.querySelector("[data-add-frontal]").addEventListener("click", () => {
    const selected = readFrontal();
    if (!Number.isFinite(selected.price)) return;
    putInCart({ id: `f_${selected.id}_${selected.length}`, k: "frontal", o: [selected.id, selected.length], n: selected.name, p: selected.price });
  });
  updateFrontal();
})();
