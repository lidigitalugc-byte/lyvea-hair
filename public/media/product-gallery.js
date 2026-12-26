(() => {
  "use strict";

  const views = [
    { key: "original", label: "Original photo", position: "50% 50%" },
    { key: "lace-reference", label: "Lace & hairline", source: "/media/lyvea-lace-reference.jpg" },
    { key: "cap-reference", label: "Inside the cap", source: "/media/lyvea-cap-reference.jpg" },
  ];
  const referenceNote = "Illustrative construction reference, not a photo of this exact wig. Lace, cap and fittings vary by style; confirm details with Lyvea Hair.";
  const dialog = document.createElement("dialog");
  dialog.className = "lyvea-gallery-dialog";
  dialog.setAttribute("aria-labelledby", "lyvea-gallery-title");
  dialog.innerHTML = `
    <div class="lyvea-gallery-dialog__head">
      <div><p class="eyebrow">A closer look</p><h2 id="lyvea-gallery-title"></h2></div>
      <button class="lyvea-gallery-dialog__close" type="button" aria-label="Close enlarged photo">Close</button>
    </div>
    <figure class="lyvea-gallery-dialog__figure">
      <img class="lyvea-gallery-dialog__image" alt="">
      <figcaption class="lyvea-gallery-dialog__caption"></figcaption>
    </figure>
    <div class="lyvea-gallery-dialog__thumbs" aria-label="Choose a photo view"></div>
    <p class="lyvea-gallery-dialog__note"></p>`;
  document.body.append(dialog);

  const dialogImage = dialog.querySelector(".lyvea-gallery-dialog__image");
  const dialogTitle = dialog.querySelector("#lyvea-gallery-title");
  const dialogCaption = dialog.querySelector(".lyvea-gallery-dialog__caption");
  const dialogThumbs = dialog.querySelector(".lyvea-gallery-dialog__thumbs");
  const dialogNote = dialog.querySelector(".lyvea-gallery-dialog__note");
  const closeButton = dialog.querySelector(".lyvea-gallery-dialog__close");
  let activeGallery = null;
  let opener = null;

  function applyView(gallery, index) {
    const view = views[index];
    gallery.selected = index;
    gallery.image.dataset.view = view.key;
    gallery.image.src = view.source || gallery.source;
    gallery.image.alt = view.source
      ? `${view.label} — illustrative construction reference, not this exact wig`
      : gallery.name;
    gallery.image.style.setProperty("--crop-position", view.position || "50% 50%");
    if (gallery.note) {
      gallery.note.textContent = view.source ? referenceNote : "";
      gallery.note.hidden = !view.source;
    }
    const trigger = gallery.image.closest(".lyvea-gallery__open");
    if (trigger) trigger.setAttribute("aria-label", `Enlarge ${view.label.toLowerCase()} for ${gallery.name}`);
    gallery.thumbs.querySelectorAll("button").forEach((button, thumbIndex) => {
      button.setAttribute("aria-pressed", String(index === thumbIndex));
    });
  }

  function setView(gallery, index) {
    const view = views[index];
    applyView(gallery, index);
    if (gallery.thumbs === dialogThumbs && activeGallery) {
      applyView(activeGallery, index);
    }
    if (gallery === activeGallery || gallery.thumbs === dialogThumbs) {
      applyView({ source: gallery.source, name: gallery.name, image: dialogImage, thumbs: dialogThumbs, note: dialogNote }, index);
      dialogCaption.textContent = view.label;
    }
  }

  function makeThumbs(gallery, host, source, name) {
    views.forEach((view, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "lyvea-gallery__thumb";
      button.setAttribute("aria-label", `${view.label} of ${name}`);
      button.setAttribute("aria-pressed", "false");
      const preview = document.createElement("img");
      preview.src = view.source || source;
      preview.alt = "";
      preview.setAttribute("aria-hidden", "true");
      preview.dataset.view = view.key;
      preview.style.setProperty("--crop-position", view.position || "50% 50%");
      preview.loading = "lazy";
      const label = document.createElement("span");
      label.textContent = view.label;
      const frame = document.createElement("span");
      frame.className = "lyvea-gallery__thumb-frame";
      frame.append(preview);
      button.append(frame, label);
      button.addEventListener("click", () => setView(gallery, index));
      host.append(button);
    });
  }

  function openGallery(gallery, trigger) {
    activeGallery = gallery;
    opener = trigger;
    dialogTitle.textContent = gallery.name;
    dialogImage.src = gallery.source;
    dialogThumbs.replaceChildren();
    const dialogGallery = { ...gallery, image: dialogImage, thumbs: dialogThumbs, note: dialogNote };
    makeThumbs(dialogGallery, dialogThumbs, gallery.source, gallery.name);
    setView(dialogGallery, gallery.selected);
    if (!dialog.open) dialog.showModal();
    closeButton.focus();
  }

  function enhanceCard(card, kind) {
    if (card.dataset.lyveaGallery === "ready") return;
    const image = card.querySelector(":scope > img");
    if (!image || !image.getAttribute("src")) return;
    const heading = card.querySelector("h3");
    const name = heading?.textContent.trim() || image.alt || "Lyvea Hair wig";
    const source = image.getAttribute("src");
    const wrapper = document.createElement("div");
    wrapper.className = "lyvea-gallery";
    wrapper.setAttribute("role", "group");
    wrapper.setAttribute("aria-label", `${name} photo gallery`);
    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.className = "lyvea-gallery__open";
    openButton.setAttribute("aria-label", `Enlarge original photo of ${name}`);
    image.classList.add("lyvea-gallery__image");
    image.dataset.view = "original";
    image.before(wrapper);
    openButton.append(image);
    const actionLabel = document.createElement("span");
    actionLabel.className = "lyvea-gallery__open-label";
    actionLabel.textContent = "Enlarge photo";
    openButton.append(actionLabel);
    const thumbs = document.createElement("div");
    thumbs.className = "lyvea-gallery__thumbs";
    thumbs.setAttribute("aria-label", "Choose a photo view");
    const note = document.createElement("p");
    note.className = "lyvea-gallery__reference-note";
    note.hidden = true;
    wrapper.append(openButton, thumbs, note);
    card.dataset.lyveaGallery = "ready";
    const gallery = { card, kind, name, source, image, thumbs, note, selected: 0 };
    makeThumbs(gallery, thumbs, source, name);
    setView(gallery, 0);
    openButton.addEventListener("click", () => openGallery(gallery, openButton));
  }

  function enhanceProducts(container) {
    if (!container) return;
    for (const card of container.querySelectorAll(".card")) {
      const action = [...card.querySelectorAll("button[onclick]")].map(button => button.getAttribute("onclick") || "");
      const isReadyOrStyle = container.id === "grid" && action.some(value => /addS\(['"](?:w|s)\w+['"]\)/.test(value));
      const isPreorder = container.id === "pgrid" && action.some(value => /addP\(['"]p\d+['"]\)/.test(value));
      if (isReadyOrStyle || isPreorder) enhanceCard(card, isPreorder ? "preorder" : "catalog");
    }
  }

  const grids = [document.getElementById("grid"), document.getElementById("pgrid")].filter(Boolean);
  grids.forEach(grid => {
    enhanceProducts(grid);
    new MutationObserver(() => enhanceProducts(grid)).observe(grid, { childList: true, subtree: true });
  });

  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    dialog.close();
  });
  dialog.addEventListener("close", () => {
    activeGallery = null;
    if (opener?.isConnected) opener.focus();
    opener = null;
  });
  dialog.addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    const controls = [...dialog.querySelectorAll("button:not(:disabled)")];
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
})();
