const express = require("express");
const path = require("node:path");

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({
  limit: "256kb",
  verify(req, res, buffer) {
    if (req.path === "/api/webhook") req.rawBody = Buffer.from(buffer);
  },
}));

function configured(keys, message = "Payments are not configured yet. Please order on WhatsApp.") {
  return (req, res, next) => {
    if (keys.some((key) => !process.env[key])) {
      return res.status(503).json({ error: message });
    }
    next();
  };
}

const paystack = configured(["PAYSTACK_SECRET_KEY"]);
app.use("/api/reviews", (req, res, next) => process.env.DATABASE_URL ? next()
  : res.status(503).json({ error: "Reviews are not set up yet.", code: "not_configured" }));
app.use("/api", require("./routes/reviews").createReviewRouter());
app.get("/api/currency", require("./routes/currency"));
app.post(
  "/api/checkout",
  configured(["PAYSTACK_SECRET_KEY", "SITE_URL"]),
  require("./routes/checkout")
);
app.get("/api/verify", paystack, require("./routes/verify"));
app.post(
  "/api/webhook",
  paystack,
  (req, res, next) => process.env.DATABASE_URL || (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY)
    ? next() : res.status(503).json({ error: "Order storage is not configured." }),
  require("./routes/webhook")
);

for (const route of ["/api/checkout", "/api/verify", "/api/webhook"]) {
  app.all(route, (req, res) => res.status(405).json({ error: "Method not allowed" }));
}

// On Vercel the CDN serves public/ before this server is reached. These routes
// do the same job when the server runs on its own with `npm start`.
const PUBLIC = path.join(__dirname, "public");
app.use("/media", express.static(path.join(PUBLIC, "media"), { dotfiles: "deny" }));
app.get("/logo.svg", (_req, res) => res.sendFile(path.join(PUBLIC, "logo.svg")));
app.get(["/", "/index.html"], (req, res) => {
  res.set("Cache-Control", "no-cache");
  res.sendFile(path.join(PUBLIC, "index.html"));
});
app.use((req, res) => res.status(404).json({ error: "Not found" }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  console.error("Request failed:", req.method, req.path, err.type || err.name);
  res.status(status).json({
    error: status === 400 ? "Invalid JSON request" : "Request could not be completed",
  });
});

const port = Number(process.env.PORT) || 5000;
app.listen(port, "0.0.0.0", () => {
  console.log(`Lyvea Hair is listening on port ${port}`);
  if (!process.env.PAYSTACK_SECRET_KEY || !process.env.SITE_URL) {
    console.log("Checkout is unavailable until Paystack and SITE_URL are configured.");
  }
  if (!process.env.DATABASE_URL) {
    console.log("Paid-order storage is unavailable until DATABASE_URL is configured.");
  }
});
