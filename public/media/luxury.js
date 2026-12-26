(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const header = $("header");
  const nav = $(".nav nav");

  if (!header || !nav) return;

  const importedBanner = $("#preorder .pbanner");
  if (importedBanner) {
    importedBanner.src = "/media/lyvea-boutique-serums.jpg";
    importedBanner.alt = "Lyvea Hair boutique concept with wigs, bundles, branded presentation boxes and hair serums in the corner";
    importedBanner.width = 1024;
    importedBanner.height = 1024;
    importedBanner.loading = "lazy";
    importedBanner.decoding = "async";
  }

  // Remove the stacked promo/video additions from the earlier storefront pass.
  $$(".ticker, .peek, .sig, #motion, #edit, .vidcard").forEach((node) => node.remove());
  $$(".reels video, .sig video, .vidcard video, .peek video").forEach((video) => {
    video.pause();
    video.removeAttribute("src");
    video.load();
  });
  $$(".heroph").forEach((node) => node.remove());
  const hero = $("#hero");
  if (hero) {
    hero.classList.remove("hero2", "hasvid", "hasimg");
    hero.style.removeProperty("background-image");
    hero.style.removeProperty("background-position");
    const legacyVideo = $("#heroVid");
    if (legacyVideo) {
      legacyVideo.pause();
      legacyVideo.remove();
    }
    const oldImage = $(".heroimg", hero);
    if (oldImage) oldImage.remove();
    const campaign = document.createElement("img");
    campaign.className = "campaign-photo";
    campaign.src = "/media/lyvea-three-models-campaign.jpg";
    campaign.alt = "Three adult Black models in elegant white gowns, seated on a stone platform beside Lyvea Hair presentation boxes";
    campaign.width = 1024;
    campaign.height = 1024;
    campaign.fetchPriority = "high";
    $(".wrap", hero).appendChild(campaign);
  }

  // A small, deliberate edit of the existing category destinations.
  const catGrid = $("#catGrid");
  if (catGrid) {
    catGrid.innerHTML = `
      <a class="cat" href="#wigs">
        <img src="/media/models/w4.jpg" alt="Blonde glossy wave on a Black editorial model" loading="lazy">
        <span>Ready to wear<small>Wigs, ready for your day</small></span>
      </a>
      <a class="cat" href="#bundles">
        <img src="/media/lyvea-natural-bundle.jpg" alt="Illustrative natural-colour hair bundle portrait" loading="lazy">
        <span>Natural colour<small>Human-hair bundles</small></span>
      </a>
      <a class="cat" href="#bundles">
        <img src="/media/lyvea-blonde-bundle.jpg" alt="Illustrative 613 blonde hair bundle portrait" loading="lazy">
        <span>613 Blonde<small>Human-hair bundles</small></span>
      </a>
      <a class="cat" href="#wigs">
        <img src="/media/models/w3.jpg" alt="Black glossy body wave on a Black editorial model" loading="lazy">
        <span>Body wave<small>Find your everyday texture</small></span>
      </a>`;
    const imageNote = document.createElement("p");
    imageNote.className = "image-note";
    imageNote.textContent = "Hairstyles are shown for reference; actual colour and finish may vary.";
    catGrid.after(imageNote);
    $$("img", catGrid).forEach((image) => {
      image.addEventListener("error", () => {
        if (image.src.includes("lyvea-natural-bundle")) image.src = "/media/cat-bundles.jpg";
        else if (image.src.includes("lyvea-blonde-bundle")) image.src = "/media/cat-bundles.jpg";
        else if (image.src.includes("lyvea-wave-wig")) image.src = "/media/cat-wigs.jpg";
        else image.removeAttribute("src");
      }, { once: true });
    });
  }

  // Make the existing routes comfortable to reach on small screens.
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "mobile-toggle";
  toggle.setAttribute("aria-label", "Open navigation");
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", "primary-navigation");
  toggle.innerHTML = "<span aria-hidden=\"true\"></span>";
  nav.id = "primary-navigation";
  $(".nav").insertBefore(toggle, nav);

  const closeMenu = () => {
    header.classList.remove("menu-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open navigation");
  };

  toggle.addEventListener("click", () => {
    const isOpen = header.classList.toggle("menu-open");
    toggle.setAttribute("aria-expanded", String(isOpen));
    toggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  });
  $$("a", nav).forEach((link) => link.addEventListener("click", closeMenu));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 700) closeMenu();
  }, { passive: true });

  // Give the existing live cart a compact, accessible label and update it as
  // its original cart count changes. Checkout behavior remains untouched.
  const cartCount = $("#cnt");
  const cartButton = $("#cartBtn");
  if (cartCount && cartButton) {
    // Keep the cart visible beside the menu on phones, not inside the menu.
    $(".nav").appendChild(cartButton);
    const syncCartLabel = () => {
      cartButton.setAttribute("aria-label", `Open cart, ${cartCount.textContent.trim()} items`);
    };
    syncCartLabel();
    new MutationObserver(syncCartLabel).observe(cartCount, { childList: true, characterData: true, subtree: true });
  }

  // Keep route selection mirrored in the header after hash navigation.
  const syncNavigation = () => {
    const current = (location.hash || "#home").slice(1);
    const active = current === "home" || current === "finder" || current === "lookbook" || current === "why"
      ? "home"
      : ["wigs", "styles", "bundles", "preorder", "care", "saved"].includes(current) ? "shop"
        : ["revamp", "training", "classes"].includes(current) ? "services"
          : ["guide", "faq"].includes(current) ? "guides"
            : current;
    $$("[data-v]", header).forEach((link) => link.classList.toggle("on", link.dataset.v === active));
  };
  window.addEventListener("hashchange", syncNavigation);
  syncNavigation();

  // Share public collection routes, never a private Preview URL or saved list.
  const tabs = $("#shop .tabs");
  if (tabs) {
    const collections = {
      wig: { hash: "wigs", name: "Wigs" },
      style: { hash: "styles", name: "More styles" },
      bundles: { hash: "bundles", name: "Bundles & frontals" },
      preorder: { hash: "preorder", name: "Imported pre-order" },
      care: { hash: "care", name: "Tools & care" },
    };
    const sharing = document.createElement("div");
    sharing.className = "collection-sharing";
    sharing.innerHTML = `<span class="collection-sharing__name"></span>
      <button type="button" class="ghost" data-copy>Copy collection link</button>
      <button type="button" class="ghost" data-share hidden>Share</button>
      <span role="status" aria-live="polite"></span>
      <input aria-label="Collection link to copy" readonly hidden>`;
    tabs.after(sharing);
    const status = $('[role="status"]', sharing);
    const manual = $("input", sharing);
    const current = () => collections[$('button[aria-pressed="true"]', tabs)?.dataset.t];
    const shareData = () => {
      const collection = current();
      return collection && {
        title: `${collection.name} | Lyvea Hair`,
        url: `https://lyveahair.co.ke/#${collection.hash}`,
      };
    };
    const syncSharing = () => {
      const collection = current();
      sharing.hidden = !collection;
      status.textContent = "";
      manual.hidden = true;
      if (collection) {
        $(".collection-sharing__name", sharing).textContent = collection.name;
        manual.value = shareData().url;
      }
    };
    const copy = async () => {
      const data = shareData();
      if (!data) return;
      try {
        await navigator.clipboard.writeText(data.url);
        status.textContent = "Collection link copied.";
      } catch {
        manual.value = data.url;
        manual.hidden = false;
        manual.focus();
        manual.select();
        status.textContent = "Copy the selected link to share this collection.";
      }
    };
    $("[data-copy]", sharing).addEventListener("click", copy);
    const shareButton = $("[data-share]", sharing);
    shareButton.hidden = typeof navigator.share !== "function";
    shareButton.addEventListener("click", async () => {
      const data = shareData();
      if (!data) return;
      try {
        await navigator.share(data);
      } catch (error) {
        if (error.name !== "AbortError") await copy();
      }
    });
    $$("button[data-t]", tabs).forEach((button) => {
      button.addEventListener("click", () => {
        const collection = collections[button.dataset.t];
        if (collection && location.hash !== `#${collection.hash}`) {
          location.hash = collection.hash;
        }
        syncSharing();
      });
    });
    new MutationObserver(syncSharing).observe(tabs, {
      subtree: true, attributes: true, attributeFilter: ["aria-pressed"],
    });
    syncSharing();
  }
})();
