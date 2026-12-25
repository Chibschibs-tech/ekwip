-- Migration 008. Sans effet si elle est relancée.
-- 1. Images ajoutées depuis l’administration : VARCHAR(500) les refusait ou les coupait.
-- 2. Compteur partagé des tentatives (connexion, formulaires, commandes).

ALTER TABLE products   ALTER COLUMN thumbnail TYPE TEXT;
ALTER TABLE categories ALTER COLUMN image TYPE TEXT;
ALTER TABLE brands     ALTER COLUMN logo TYPE TEXT;
ALTER TABLE banners    ALTER COLUMN image TYPE TEXT;
ALTER TABLE banners    ADD COLUMN IF NOT EXISTS mobile_image TEXT;
ALTER TABLE banners    ALTER COLUMN mobile_image TYPE TEXT;

CREATE TABLE IF NOT EXISTS rate_limits (
  key VARCHAR(100) PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1,
  reset_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rate_limits_reset ON rate_limits(reset_at);

-- 3. Recherche des commandes et des demandes d’un client (espace client, limite par adresse).
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(lower(customer_email), created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quote_requests_email ON quote_requests(lower(customer_email), created_at DESC);
