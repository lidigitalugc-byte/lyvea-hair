const crypto = require("crypto");
const db = require("../db");

// Paystack calls this when a payment succeeds, even if the customer closes the page.
module.exports = async (req, res) => {
  const signature = req.headers["x-paystack-signature"];
  if (typeof signature !== "string" || !/^[a-f0-9]{128}$/i.test(signature)) {
    return res.status(401).end();
  }
  if (!Buffer.isBuffer(req.rawBody)) return res.status(400).end();
  const expected = crypto.createHmac("sha512", process.env.PAYSTACK_SECRET_KEY)
    .update(req.rawBody).digest();
  if (!crypto.timingSafeEqual(expected, Buffer.from(signature, "hex"))) {
    return res.status(401).end();
  }

  if (req.body.event === "charge.success") {
    const t = req.body.data;
    if (!t || t.status !== "success" || t.currency !== "KES" ||
        typeof t.reference !== "string" || !t.reference ||
        !Number.isSafeInteger(t.amount) || t.amount <= 0) {
      return res.status(400).json({ error: "Invalid payment event" });
    }
    const m = t.metadata && typeof t.metadata === "object" ? t.metadata : {};
    try {
      await db.query(
        `INSERT INTO public.orders
          (reference, name, email, phone, address, items, amount_kes, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'paid')
         ON CONFLICT (reference) DO UPDATE SET
          name = EXCLUDED.name,
          email = EXCLUDED.email,
          phone = EXCLUDED.phone,
          address = EXCLUDED.address,
          items = EXCLUDED.items,
          amount_kes = EXCLUDED.amount_kes,
          status = EXCLUDED.status`,
        [
          t.reference,
          m.name,
          t.customer && t.customer.email,
          m.phone,
          m.address,
          m.items,
          t.amount / 100,
        ]
      );
    } catch (error) {
      // A non-2xx response tells Paystack to retry delivery.
      console.error("Order insert failed:", error.code || error.name);
      return res.status(500).end();
    }
  }
  res.status(200).end();
};
