(() => {
  "use strict";

  const anchor = document.getElementById("hero");
  if (!anchor) return;

  const section = document.createElement("section");
  section.id = "customer-reviews";
  section.classList.toggle("vshow", document.body.dataset.view === "home");
  section.setAttribute("aria-labelledby", "customer-reviews-title");
  section.innerHTML = `
    <div class="wrap review-wrap">
      <div class="review-heading">
        <div>
          <p class="eyebrow">Your Lyvea experience</p>
          <h2 id="customer-reviews-title">Worn with confidence.<br><em>Shared with care.</em></h2>
          <p class="review-intro">Honest notes from Lyvea customers, published only with permission.</p>
        </div>
        <div class="review-summary" aria-live="polite"></div>
      </div>
      <div class="customer-review-list" aria-live="polite" aria-busy="true"></div>
      <div class="review-invitation">
        <div><p class="eyebrow">A note from you</p><h3>Worn it? Tell us about it.</h3><p>Share your experience with the hair, fit and finish. Every submission is reviewed privately before it can appear here.</p></div>
        <button type="button" class="ghost review-toggle" aria-expanded="false" aria-controls="review-form">Share a review</button>
      </div>
      <form id="review-form" hidden>
        <div class="review-form-grid">
          <label>Display name<input name="displayName" maxlength="60" required autocomplete="given-name"></label>
          <label>Your rating<select name="rating" required><option value="">Choose a rating</option><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select></label>
        </div>
        <label>Your review<textarea name="review" minlength="20" maxlength="1000" required rows="4" placeholder="Tell us what you loved about your Lyvea piece."></textarea></label>
        <label class="review-permission"><input type="checkbox" name="permission" required> <span>I agree that Lyvea Hair may publish this review and display name.</span></label>
        <label class="review-honeypot" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
        <div class="review-submit-row"><p class="review-form-note">Your review and display name will appear here as soon as you submit.</p><button type="submit">Submit review</button></div>
        <p class="review-form-status" role="status" aria-live="polite"></p>
      </form>
      <div class="review-pagination"></div>
    </div>`;
  anchor.after(section);

  const list = section.querySelector(".customer-review-list");
  const summary = section.querySelector(".review-summary");
  const pagination = section.querySelector(".review-pagination");
  const form = section.querySelector("#review-form");
  const toggle = section.querySelector(".review-toggle");
  const status = section.querySelector(".review-form-status");
  let page = 1;
  let hasMore = false;
  let submissionId = "";
  let sending = false;

  const node = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };

  const footerCopy = document.querySelector("footer .fcopy");
  if (footerCopy && !footerCopy.querySelector("[data-review-links]")) {
    const reviewLinks = node("span", "review-footer-links");
    reviewLinks.dataset.reviewLinks = "true";
    const publicLink = node("a", "", "Customer reviews");
    publicLink.href = "#home";
    publicLink.addEventListener("click", (event) => {
      event.preventDefault();
      if (location.hash !== "#home") location.hash = "#home";
      window.setTimeout(() => section.scrollIntoView({ behavior: "smooth", block: "start" }), 90);
    });
    reviewLinks.append(publicLink);
    footerCopy.append(reviewLinks);
  }

  function setLoading() {
    list.setAttribute("aria-busy", "true");
    list.replaceChildren();
    const skeleton = node("div", "review-skeleton");
    skeleton.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 2; i++) {
      const item = node("div", "review-skeleton-item");
      item.append(node("span"), node("span"), node("span"));
      skeleton.append(item);
    }
    list.append(skeleton);
  }

  async function loadReviews(nextPage = 1) {
    page = nextPage;
    setLoading();
    pagination.replaceChildren();
    try {
      const response = await fetch(`/api/reviews?page=${encodeURIComponent(page)}`, {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      const result = await response.json().catch(() => ({}));
      if (result.code === "not_configured") {
        // No reviews database yet: leave the section out rather than show an error.
        section.style.display = "none";
        document.querySelector("[data-review-links]")?.remove();
        return;
      }
      if (!response.ok) throw new Error("We couldn't load customer reviews just now.");
      const reviews = Array.isArray(result.reviews) ? result.reviews : [];
      const count = Number(result.summary?.count) || 0;
      const average = Number(result.summary?.average);
      hasMore = Boolean(result.hasMore);
      summary.replaceChildren();
      if (count > 0) {
        const number = node("strong", "review-average", Number.isFinite(average) ? average.toFixed(1) : "—");
        const rounded = Math.round(Math.max(0, Math.min(5, average || 0)));
        const rating = node("span", "review-stars", "★".repeat(rounded) + "☆".repeat(5 - rounded));
        rating.setAttribute("aria-label", `${average.toFixed(1)} out of 5 stars`);
        const meta = node("span", "review-count", `${count} ${count === 1 ? "customer review" : "customer reviews"}`);
        summary.append(number, rating, meta);
      }
      list.replaceChildren();
      if (!reviews.length) {
        list.append(node("div", "review-empty", "No customer reviews have been shared yet. Be the first to tell us about your Lyvea experience."));
      } else {
        for (const review of reviews) {
          const article = node("article", "customer-review");
          const top = node("div", "customer-review-top");
          const stars = node("span", "customer-review-stars", "★".repeat(Math.max(0, Math.min(5, Number(review.rating) || 0))));
          stars.setAttribute("aria-label", `${Number(review.rating) || 0} out of 5 stars`);
          const date = node("time", "customer-review-date");
          if (review.publishedAt) {
            const parsedDate = new Date(review.publishedAt);
            if (!Number.isNaN(parsedDate.getTime())) {
              date.dateTime = parsedDate.toISOString();
              date.textContent = new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "long", year: "numeric" }).format(parsedDate);
            }
          }
          const quote = node("p", "customer-review-quote", review.review || "");
          const author = node("cite", "customer-review-author", review.displayName || "");
          top.append(stars, date);
          article.append(top, quote, author);
          list.append(article);
        }
      }
      list.setAttribute("aria-busy", "false");
      if (page > 1) {
        const previous = node("button", "review-more", "Previous reviews");
        previous.type = "button";
        previous.addEventListener("click", () => loadReviews(page - 1));
        pagination.append(previous);
      }
      if (hasMore) {
        const more = node("button", "review-more", "More customer stories");
        more.type = "button";
        more.addEventListener("click", () => loadReviews(page + 1));
        pagination.append(more);
      }
    } catch (error) {
      summary.replaceChildren();
      list.setAttribute("aria-busy", "false");
      const errorBox = node("div", "review-load-error");
      errorBox.append(node("p", "", error.message || "Reviews are temporarily unavailable."));
      const retry = node("button", "ghost", "Try again");
      retry.type = "button";
      retry.addEventListener("click", () => loadReviews(page));
      errorBox.append(retry);
      list.replaceChildren(errorBox);
    }
  }

  toggle.addEventListener("click", () => {
    form.hidden = !form.hidden;
    toggle.setAttribute("aria-expanded", String(!form.hidden));
    toggle.textContent = form.hidden ? "Share a review" : "Close form";
    if (!form.hidden) form.querySelector('[name="displayName"]').focus();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending || !form.reportValidity()) return;
    const data = new FormData(form);
    if (!submissionId) submissionId = crypto.randomUUID();
    const submitButton = form.querySelector('[type="submit"]');
    sending = true;
    submitButton.disabled = true;
    submitButton.textContent = "Sending…";
    status.className = "review-form-status";
    status.textContent = "";
    const payload = {
      displayName: String(data.get("displayName") || "").trim(),
      rating: Number(data.get("rating")),
      review: String(data.get("review") || "").trim(),
      permission: data.get("permission") === "on",
      website: String(data.get("website") || ""),
      submissionId,
    };
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      let result = {};
      try { result = await response.json(); } catch { /* An empty response is handled below. */ }
      if (response.status !== 202) {
        const message = response.status === 429
          ? (result.error || "Please wait a little before submitting another review.")
          : (result.error || "We couldn't send your review. Your details are still here—please try again.");
        throw new Error(message);
      }
      form.reset();
      submissionId = "";
      status.classList.add("is-success");
      status.textContent = result.message || "Thank you. Your review is now on the site.";
      window.LyveaTrack?.("review_submitted");
      loadReviews(1);
    } catch (error) {
      status.classList.add("is-error");
      status.textContent = error.message || "We couldn't send your review. Please try again.";
    } finally {
      sending = false;
      submitButton.disabled = false;
      submitButton.textContent = "Submit review";
    }
  });

  loadReviews();
})();
