-- Migration 010. Sans effet si elle est relancée.
-- Mise à jour du catalogue à partir des listes de prix des fournisseurs (/admin/catalogue/fournisseurs).
-- Rien n’est ajouté à la table products : coûts et fournisseurs restent hors du catalogue public.

-- 1. Règle de prix, modifiable dans l’administration. Le coefficient de départ est mesuré sur le catalogue
--    en place (médiane prix de vente / prix d’achat) : il ne figure donc jamais dans le dépôt.
CREATE TABLE IF NOT EXISTS supplier_settings (
  id VARCHAR(20) PRIMARY KEY DEFAULT 'default',
  coefficient NUMERIC(8,4),
  initial_coefficient NUMERIC(8,4),
  category_coefficients JSONB NOT NULL DEFAULT '{}'::jsonb,
  rounding VARCHAR(10) NOT NULL DEFAULT 'none',
  threshold INTEGER NOT NULL DEFAULT 20,
  column_maps JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by VARCHAR(255)
);
INSERT INTO supplier_settings (id, coefficient, initial_coefficient)
SELECT 'default', k, k FROM (
  SELECT round((percentile_cont(0.5) WITHIN GROUP (ORDER BY price / cost_price))::numeric, 4) AS k
  FROM products WHERE product_type = 'sale' AND price > 0 AND cost_price > 0
) AS mesure
ON CONFLICT (id) DO NOTHING;

-- 2. Listes importées et leurs lignes.
CREATE TABLE IF NOT EXISTS supplier_lists (
  id VARCHAR(50) PRIMARY KEY,
  supplier VARCHAR(30) NOT NULL,
  series VARCHAR(30) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_hash VARCHAR(64) NOT NULL,
  list_date DATE NOT NULL,
  stats JSONB NOT NULL DEFAULT '{}'::jsonb,
  ready BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by VARCHAR(255)
);
CREATE TABLE IF NOT EXISTS supplier_offers (
  list_id VARCHAR(50) NOT NULL REFERENCES supplier_lists(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  sheet VARCHAR(100) NOT NULL,
  row_number INTEGER NOT NULL,
  reference VARCHAR(100) NOT NULL,
  reference_key VARCHAR(100) NOT NULL,
  designation TEXT NOT NULL,
  brand VARCHAR(100),
  family VARCHAR(255),
  section VARCHAR(255),
  price NUMERIC(12,2),
  list_price NUMERIC(12,2),
  availability VARCHAR(100),
  available BOOLEAN,
  issue VARCHAR(30),
  PRIMARY KEY (list_id, position)
);
CREATE INDEX IF NOT EXISTS idx_supplier_offers_key ON supplier_offers(reference_key);

-- 3. Mises à jour : préparation, journal des valeurs avant et après, annulation.
CREATE TABLE IF NOT EXISTS supplier_runs (
  id VARCHAR(50) PRIMARY KEY,
  status VARCHAR(10) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'applied', 'undone')),
  list_ids JSONB NOT NULL,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  summary JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by VARCHAR(255),
  compared_at TIMESTAMPTZ,
  applied_at TIMESTAMPTZ,
  applied_by VARCHAR(255),
  undone_at TIMESTAMPTZ,
  undone_by VARCHAR(255)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_supplier_runs_draft ON supplier_runs(status) WHERE status = 'draft';

CREATE TABLE IF NOT EXISTS supplier_run_items (
  run_id VARCHAR(50) NOT NULL REFERENCES supplier_runs(id) ON DELETE CASCADE,
  key VARCHAR(160) NOT NULL,
  kind VARCHAR(20) NOT NULL,
  product_id VARCHAR(50),
  sku VARCHAR(100),
  name VARCHAR(255),
  slug VARCHAR(255),
  reference_key VARCHAR(100),
  supplier VARCHAR(30),
  offers JSONB NOT NULL DEFAULT '[]'::jsonb,
  offer VARCHAR(80),
  cheaper NUMERIC(12,2),
  change NUMERIC(10,1),
  old_cost NUMERIC(10,2),
  new_cost NUMERIC(10,2),
  old_price NUMERIC(10,2),
  new_price NUMERIC(10,2),
  old_stock INTEGER,
  new_stock INTEGER,
  category_id VARCHAR(50),
  brand_id VARCHAR(50),
  reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  search TEXT NOT NULL DEFAULT '',
  rank INTEGER NOT NULL DEFAULT 0,
  selectable BOOLEAN NOT NULL DEFAULT false,
  selected BOOLEAN NOT NULL DEFAULT false,
  decisions JSONB NOT NULL DEFAULT '{}'::jsonb,
  applied BOOLEAN NOT NULL DEFAULT false,
  undone VARCHAR(10),
  PRIMARY KEY (run_id, key)
);
CREATE INDEX IF NOT EXISTS idx_supplier_run_items_kind ON supplier_run_items(run_id, kind, rank);
CREATE INDEX IF NOT EXISTS idx_supplier_run_items_product ON supplier_run_items(product_id) WHERE applied;

-- 4. Décisions durables : même produit ou non malgré une référence différente, prix de vente verrouillé.
CREATE TABLE IF NOT EXISTS supplier_links (
  supplier VARCHAR(30) NOT NULL,
  reference_key VARCHAR(100) NOT NULL,
  product_id VARCHAR(50) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  same BOOLEAN NOT NULL,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_by VARCHAR(255),
  PRIMARY KEY (supplier, reference_key, product_id)
);
CREATE TABLE IF NOT EXISTS supplier_locks (
  product_id VARCHAR(50) PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  locked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  locked_by VARCHAR(255)
);
