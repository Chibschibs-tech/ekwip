-- Annule scripts/012-categories.sql. Sans effet s’il est relancé ou si le classement n’a jamais été appliqué.
-- Un produit reclassé à la main depuis garde sa nouvelle catégorie.

BEGIN;

CREATE TABLE IF NOT EXISTS category_moves (
  product_id VARCHAR(50) PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  from_category VARCHAR(50) NOT NULL,
  to_category VARCHAR(50) NOT NULL,
  moved_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

UPDATE products p SET category_id = m.from_category, updated_at = now() FROM category_moves m
WHERE m.product_id = p.id AND p.category_id = m.to_category AND EXISTS (SELECT 1 FROM categories c WHERE c.id = m.from_category);
DELETE FROM category_moves;

-- Les catégories créées disparaissent si elles sont vides, et des filtres avec elles.
WITH supprimees AS (
  DELETE FROM categories c WHERE c.id IN ('cat-tablets', 'cat-consumables', 'cat-scanners', 'cat-input', 'cat-audio-video', 'cat-bags', 'cat-docks', 'cat-components', 'cat-projection')
    AND NOT EXISTS (SELECT 1 FROM products p WHERE p.category_id = c.id)
  RETURNING c.id
)
UPDATE attributes a SET categories = a.categories - (SELECT array_agg(id::text) FROM supprimees), updated_at = now()
WHERE a.categories ?| (SELECT array_agg(id::text) FROM supprimees);

UPDATE categories c SET product_count = (SELECT count(*) FROM products p WHERE p.category_id = c.id AND p.status = 'active');

COMMIT;
