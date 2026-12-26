module.exports = async (req, res) => {
  const ref = req.query.reference;
  if (typeof ref !== "string" || !ref || ref.length > 128) {
    return res.status(400).json({ error: "Invalid reference" });
  }
  const r = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(ref), {
    signal: AbortSignal.timeout(15000),
    headers: { Authorization: "Bearer " + process.env.PAYSTACK_SECRET_KEY }
  });
  const d = await r.json();
  if (!r.ok || !d.status || !d.data) {
    return res.status(502).json({ error: "Paystack could not verify this payment. Please try again." });
  }
  res.json({
    paid: d.data.status === "success" && d.data.currency === "KES" && d.data.reference === ref,
    reference: ref,
  });
};
