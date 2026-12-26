-- Run once on a new, empty database (for example in Neon's SQL Editor).
-- Never run it from application startup or the deployment build.
CREATE TABLE IF NOT EXISTS public.orders (
  reference TEXT PRIMARY KEY,
  name TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  items TEXT,
  amount_kes NUMERIC(12, 2) NOT NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.customer_reviews (
  id UUID PRIMARY KEY,
  display_name VARCHAR(60) NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 60),
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review_text VARCHAR(1000) NOT NULL CHECK (char_length(review_text) BETWEEN 20 AND 1000),
  status VARCHAR(10) NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
  consent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  moderated_at TIMESTAMPTZ,
  moderated_by VARCHAR(255)
);
CREATE INDEX IF NOT EXISTS customer_reviews_status_created_idx
  ON public.customer_reviews (status, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS customer_reviews_published_idx
  ON public.customer_reviews (moderated_at DESC, id DESC) WHERE status = 'approved';
