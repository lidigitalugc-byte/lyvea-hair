const { randomUUID } = require("node:crypto");
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const db = require("../db");

const UUID = /^[a-f\d]{8}-[a-f\d]{4}-[1-8][a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
const PAGE_SIZE = 20;

function reviewInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  if (typeof body.displayName !== "string" || typeof body.review !== "string" ||
      body.permission !== true || !Number.isInteger(body.rating) ||
      body.rating < 1 || body.rating > 5) return null;
  const displayName = body.displayName.trim();
  const review = body.review.trim();
  if (displayName.length < 1 || displayName.length > 60 || review.length < 20 ||
      review.length > 1000 || /[\u0000-\u001f\u007f]/.test(displayName) ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(review)) return null;
  if (body.website !== undefined && (typeof body.website !== "string" || body.website !== "")) return null;
  const id = body.submissionId ?? randomUUID();
  if (typeof id !== "string" || !UUID.test(id)) return null;
  return { id, displayName, review, rating: body.rating };
}

function parsePage(query) {
  const value = query.page ?? "1";
  if (typeof value !== "string" || !/^[1-9]\d{0,3}$/.test(value)) return null;
  const page = Number(value);
  return page <= 500 ? page : null;
}

function requestHost(req) {
  const forwarded = req.headers["x-forwarded-host"];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return raw?.split(",")[0]?.trim() || req.headers.host?.trim() || undefined;
}

function sameOrigin(req, res, next) {
  try {
    const origin = req.get("origin");
    const host = requestHost(req);
    if (!origin || req.get("sec-fetch-site") === "cross-site") throw new Error("Origin missing");
    const parsed = new URL(origin);
    if (!["https:", "http:"].includes(parsed.protocol) || parsed.host !== host) throw new Error("Origin mismatch");
    if (!req.is("application/json")) return res.status(415).json({ error: "Send an application/json request." });
    next();
  } catch {
    res.status(403).json({ error: "Please submit this request from the Lyvea Hair website." });
  }
}

function failure(res, error) {
  console.error("Review request failed:", error.code || error.name);
  res.status(503).json({ error: "Reviews are temporarily unavailable. Please try again." });
}

function createReviewHandlers({ query = db.query } = {}) {
  return {
    async list(req, res) {
      res.set("Cache-Control", "no-store");
      const page = parsePage(req.query);
      if (!page) return res.status(400).json({ error: "Invalid page." });
      try {
        const [result, summary] = await Promise.all([
          query(`SELECT id, display_name AS "displayName", rating, review_text AS review,
            moderated_at AS "publishedAt" FROM public.customer_reviews
            WHERE status = 'approved' ORDER BY moderated_at DESC, id DESC LIMIT $1 OFFSET $2`,
          [PAGE_SIZE + 1, (page - 1) * PAGE_SIZE]),
          query(`SELECT count(*)::int AS count, round(avg(rating)::numeric, 1)::float AS average
            FROM public.customer_reviews WHERE status = 'approved'`),
        ]);
        res.json({ reviews: result.rows.slice(0, PAGE_SIZE), summary: summary.rows[0],
          page, hasMore: result.rows.length > PAGE_SIZE });
      } catch (error) { failure(res, error); }
    },
    async submit(req, res) {
      res.set("Cache-Control", "no-store");
      const input = reviewInput(req.body);
      if (!input) return res.status(400).json({ error: "Please enter a name, a rating from 1 to 5, and a review of 20–1,000 characters, and agree to publication." });
      try {
        // An idempotency key makes a retry safe if the response was lost. Reviews
        // are published straight away; a client-supplied status is never used.
        await query(`INSERT INTO public.customer_reviews
          (id, display_name, rating, review_text, status, consent_at, moderated_at)
          VALUES ($1, $2, $3, $4, 'approved', now(), now()) ON CONFLICT (id) DO NOTHING`,
        [input.id, input.displayName, input.rating, input.review]);
        res.status(202).json({ message: "Thank you! Your review is now on the site." });
      } catch (error) { failure(res, error); }
    },
  };
}

function createReviewRouter() {
  const router = express.Router();
  const handlers = createReviewHandlers();
  const submitLimit = rateLimit({
    windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false,
    message: { error: "Too many review attempts. Please try again in an hour." },
  });
  router.get("/reviews", handlers.list);
  router.post("/reviews", sameOrigin, submitLimit, handlers.submit);
  router.all("/reviews", (_req, res) => res.status(405).json({ error: "Method not allowed" }));
  return router;
}

module.exports = { reviewInput, parsePage, sameOrigin, createReviewHandlers, createReviewRouter };
