-- Migration 011. Sans effet si elle est relancée.
-- Fiches et photos des fabricants (Open Icecat) : proposition, décision, contenu publié et origine de chaque image.

CREATE TABLE IF NOT EXISTS product_sheets (
  product_id VARCHAR(50) PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  -- absent : rien d’utilisable trouvé, voir reason. Le contenu publié reste en ligne tant qu’il n’est pas remplacé ou retiré.
  state VARCHAR(20) NOT NULL CHECK (state IN ('absent', 'proposed', 'published', 'refused')),
  reason VARCHAR(20),
  search_brand VARCHAR(100),           -- référence corrigée à la main pour la recherche
  search_code VARCHAR(100),
  brand VARCHAR(100),                  -- marque et référence de la fiche trouvée
  code VARCHAR(100),
  source VARCHAR(20) NOT NULL DEFAULT 'icecat',
  source_id VARCHAR(50),
  source_title TEXT,
  fingerprint VARCHAR(64),             -- change quand le fabricant modifie sa fiche
  proposal JSONB,                      -- caractéristiques, écarts et fiche technique proposés
  sheet JSONB,                         -- fiche technique publiée
  applied JSONB NOT NULL DEFAULT '{}', -- caractéristiques écrites dans products.attributes : le reste a été saisi à la main
  checked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  published_at TIMESTAMP WITH TIME ZONE
);
CREATE INDEX IF NOT EXISTS idx_product_sheets_state ON product_sheets(state, checked_at);

-- Les photos ont leur propre table : dans products.images, le catalogue les relirait toutes à chaque rafraîchissement.
CREATE TABLE IF NOT EXISTS product_images (
  id UUID PRIMARY KEY,
  product_id VARCHAR(50) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  position SMALLINT NOT NULL,
  published BOOLEAN NOT NULL DEFAULT false,
  data BYTEA NOT NULL,                 -- WebP, 1000 px au plus
  small BYTEA NOT NULL,                -- WebP, 480 px au plus, pour les listes
  width SMALLINT NOT NULL,
  height SMALLINT NOT NULL,
  source VARCHAR(20) NOT NULL,
  source_id VARCHAR(50),
  source_url TEXT,
  source_updated VARCHAR(30),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_product_images_product ON product_images(product_id, published, position);
-- Un WebP est déjà compressé : inutile que PostgreSQL essaie encore.
ALTER TABLE product_images ALTER COLUMN data SET STORAGE EXTERNAL;
ALTER TABLE product_images ALTER COLUMN small SET STORAGE EXTERNAL;
