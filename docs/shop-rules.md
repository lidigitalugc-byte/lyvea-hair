# Shop rules

Decisions already made with the owner.

Length-based wig and bundle prices are shared between browser and server through
`media/pricing.js`. Bundle prices use the supplied chart's KSh values exactly,
including values that differ from the USD conversion. The chart supplies colour
and length prices, not texture surcharges. Do not invent additional surcharges.
All five main wigs retain their 24-inch price and use the existing length
adjustments; bobs keep their shorter length tables. Custom wigs remain a 50%
deposit, and imported pre-orders remain a 70% deposit.

Bundle textures (Straight, Curly, Body Wave, Deep Wave and Kinky) share the
existing colour-and-length prices; the user confirmed no texture surcharge.
Frontals use the supplied chart's KSh prices. The user confirmed the right-hand
HD 13×6 table is 613 blonde despite its repeated heading.

## Brand imagery

The collection uses natural-looking adult Black luxury models. When changing
models, preserve the referenced hair colour, texture, cut, parting and fringe.
The campaign header features three models in white luxury dresses seated beside
Lyvea Hair boxes. Keep all three visible at mobile and desktop sizes. Model
imagery is AI-assisted, but the user requested no AI-related wording anywhere
on the storefront, including image descriptions. Keep reference-illustration
disclaimers accurate without that wording.

## Product photos, currency and reviews

The storefront uses photo-only product galleries on wig cards. Alongside each
original image are generic lace/hairline and inside-cap reference illustrations,
inspired by examples supplied by the user. These are not photographs of the
actual stock: keep the reference disclaimer visible when selected and do not
assert unconfirmed HD lace, cap sizes, comb counts or construction specifications.
Keep original product images matched to their product.

KSh remains the canonical catalog, cart and Paystack currency. USD is a display
estimate only, with a dated rate from ExchangeRate-API and attribution. Country
detection uses a direct country.is request (only the country is read, not
retained), avoiding untrusted forwarded-IP headers. Manual KSh/USD preferences
override detection; location/rate failure falls back explicitly to KSh. Display
conversion must not mutate form values, cart amounts or payment payloads.

Customer reviews must be genuine and published with permission; never invent
testimonials or ratings. Anyone may submit without an account. The owner chose
no approval step, so reviews are public immediately.

Preserve Paystack's raw-body signature check. Do not run real transactions in tests.
