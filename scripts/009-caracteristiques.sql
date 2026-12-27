-- Migration 009. Sans effet si elle est relancée.
-- Caractéristiques comparables des produits : elles alimentent les filtres de la boutique, la fiche technique et le
-- formulaire produit. Les identifiants, noms d’adresse et catégories reprennent lib/catalogue/specs.ts.
-- À passer avant ou après la mise en ligne : sans elle, la boutique utilise les réglages du code.

-- 1. Les cinq attributs d’origine passent au format commun (« 8GB » devient « 8 Go »). Un nom ou une valeur ajoutés
--    depuis l’administration sont gardés. Une fois « Type de produit » enregistré, cette étape ne fait plus rien.
UPDATE attributes a SET
  name = CASE WHEN a.name = n.old_name THEN n.name ELSE a.name END,
  values = n.values || COALESCE((
    SELECT jsonb_agg(v) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(a.values) = 'array' THEN a.values ELSE '[]' END) AS v
    WHERE NOT n.old_values @> jsonb_build_array(v) AND NOT n.values @> jsonb_build_array(v)), '[]'),
  categories = n.categories || COALESCE((
    SELECT jsonb_agg(c) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(a.categories) = 'array' THEN a.categories ELSE '[]' END) AS c
    WHERE NOT n.categories @> jsonb_build_array(c) AND NOT n.old_categories @> jsonb_build_array(c)), '[]'),
  sort_order = n.sort_order, updated_at = now()
FROM (SELECT v.*, '["cat-laptops", "cat-desktops", "cat-smartphones"]'::jsonb AS old_categories FROM (VALUES
    ('attr-processor', 'Processeur', 'Processeur', 40, '["Intel N-series", "Intel Celeron", "Intel Pentium", "Intel Core i3", "Intel Core i5", "Intel Core i7", "Intel Core i9", "Intel Core 3", "Intel Core 5", "Intel Core 7", "Intel Core 9", "Intel Core Ultra 5", "Intel Core Ultra 7", "Intel Core Ultra 9", "Intel Xeon", "AMD Ryzen 3", "AMD Ryzen 5", "AMD Ryzen 7", "AMD Ryzen 9", "AMD Ryzen AI 5", "AMD Ryzen AI 7", "AMD Ryzen AI 9", "Snapdragon X", "Snapdragon X Plus", "Snapdragon X Elite", "Apple M2", "Apple M2 Pro", "Apple M3", "Apple M3 Pro", "Apple M4", "Apple M4 Pro"]'::jsonb, '[]'::jsonb, '["cat-desktops", "cat-laptops", "cat-servers"]'::jsonb),
    ('attr-ram', 'Mémoire RAM', 'Mémoire RAM', 50, '["4 Go", "6 Go", "8 Go", "12 Go", "16 Go", "24 Go", "32 Go", "48 Go", "64 Go", "96 Go", "128 Go"]'::jsonb, '["8GB", "16GB", "32GB", "64GB", "128GB"]'::jsonb, '["cat-desktops", "cat-iphones", "cat-laptops", "cat-multimedia", "cat-servers", "cat-smartphones"]'::jsonb),
    ('attr-storage', 'Stockage', 'Stockage', 60, '["128 Go SSD", "256 Go SSD", "512 Go SSD", "1 To SSD", "2 To SSD", "4 To SSD", "1 To HDD", "2 To HDD", "4 To HDD", "512 Go SSD · 1 To HDD", "2 x 960 Go SSD", "2 x 1 To SSD"]'::jsonb, '["256GB SSD", "512GB SSD", "1TB SSD", "2TB SSD"]'::jsonb, '["cat-desktops", "cat-laptops", "cat-servers"]'::jsonb),
    ('attr-screen', 'Écran', 'Taille d’écran', 80, '["6,7 pouces", "8,7 pouces", "11 pouces", "12,4 pouces", "13,3 pouces", "13,4 pouces", "13,5 pouces", "14 pouces", "14,5 pouces", "15,1 pouces", "15,3 pouces", "15,6 pouces", "16 pouces", "16,1 pouces", "16,3 pouces", "17,3 pouces", "21,5 pouces", "23,6 pouces", "23,8 pouces", "24 pouces", "24,5 pouces", "27 pouces", "31,5 pouces", "32 pouces", "34 pouces", "43 pouces", "50 pouces", "55 pouces", "65 pouces"]'::jsonb, '["13\"", "14\"", "15\"", "16\"", "24\"", "27\"", "32\""]'::jsonb, '["cat-accessories", "cat-accessories-it", "cat-desktops", "cat-iphones", "cat-laptops", "cat-monitors", "cat-multimedia", "cat-smartphones"]'::jsonb),
    ('attr-color', 'Couleur', 'Couleur du produit', 240, '["Noir", "Blanc", "Gris", "Argent", "Bleu", "Rose", "Vert", "Violet", "Jaune", "Or", "Cyan", "Magenta", "Cyan clair", "Magenta clair", "Trois couleurs"]'::jsonb, '[]'::jsonb, '["cat-accessories", "cat-accessories-it", "cat-iphones", "cat-multimedia", "cat-printers", "cat-smartphones"]'::jsonb)
  ) AS v(id, old_name, name, sort_order, values, old_values, categories)) AS n
WHERE a.id = n.id AND NOT EXISTS (SELECT 1 FROM attributes WHERE id = 'attr-product-type');

-- 2. Attributs absents. Un attribut existant, ou qui utilise déjà le même nom d’adresse, n’est pas modifié.
INSERT INTO attributes (id, name, slug, type, values, sort_order, categories) VALUES
  ('attr-product-type', 'Type de produit', 'type', 'select', '["Accessoire", "Adaptateur", "Adaptateur Wi-Fi", "Antivirus", "Bouteille d’encre", "Carte graphique", "Carte réseau", "Cartouche", "Casque", "Clavier", "Clavier et souris", "Clé USB", "CPL", "Disque dur externe", "Disque dur interne", "Écouteurs", "Écran", "Écran de projection", "Haut-parleur", "Imprimante", "Imprimante de tickets", "Mémoire RAM", "Module SFP", "Multiprise", "Onduleur", "Ordinateur de bureau", "Ordinateur portable", "Papier", "Point d’accès Wi-Fi", "Pointeur laser", "Régulateur de tension", "Répéteur Wi-Fi", "Routeur", "Sac et sacoche", "Scanner", "Serveur", "Smartphone", "Souris", "SSD externe", "SSD interne", "Station d’accueil", "Suite bureautique", "Support", "Switch", "Système d’exploitation", "Système Wi-Fi maillé", "Tablette", "Télécopieur", "Téléviseur", "Toner", "Traceur", "Vidéoprojecteur", "Visioconférence", "Webcam"]', 10, '["cat-accessories", "cat-accessories-it", "cat-desktops", "cat-iphones", "cat-laptops", "cat-monitors", "cat-multimedia", "cat-networking", "cat-printers", "cat-smartphones", "cat-software", "cat-storage", "cat-ups"]'),
  ('attr-usage', 'Usage', 'usage', 'select', '["Professionnel", "Station de travail", "Gaming", "Grand public"]', 20, '["cat-desktops", "cat-laptops"]'),
  ('attr-form', 'Format', 'format', 'select', '["Tour", "Format compact", "Mini PC", "Tout-en-un", "Rack"]', 30, '["cat-desktops", "cat-servers"]'),
  ('attr-processor', 'Processeur', 'processeur', 'select', '["Intel N-series", "Intel Celeron", "Intel Pentium", "Intel Core i3", "Intel Core i5", "Intel Core i7", "Intel Core i9", "Intel Core 3", "Intel Core 5", "Intel Core 7", "Intel Core 9", "Intel Core Ultra 5", "Intel Core Ultra 7", "Intel Core Ultra 9", "Intel Xeon", "AMD Ryzen 3", "AMD Ryzen 5", "AMD Ryzen 7", "AMD Ryzen 9", "AMD Ryzen AI 5", "AMD Ryzen AI 7", "AMD Ryzen AI 9", "Snapdragon X", "Snapdragon X Plus", "Snapdragon X Elite", "Apple M2", "Apple M2 Pro", "Apple M3", "Apple M3 Pro", "Apple M4", "Apple M4 Pro"]', 40, '["cat-desktops", "cat-laptops", "cat-servers"]'),
  ('attr-ram', 'Mémoire RAM', 'ram', 'select', '["4 Go", "6 Go", "8 Go", "12 Go", "16 Go", "24 Go", "32 Go", "48 Go", "64 Go", "96 Go", "128 Go"]', 50, '["cat-desktops", "cat-iphones", "cat-laptops", "cat-multimedia", "cat-servers", "cat-smartphones"]'),
  ('attr-storage', 'Stockage', 'stockage', 'select', '["128 Go SSD", "256 Go SSD", "512 Go SSD", "1 To SSD", "2 To SSD", "4 To SSD", "1 To HDD", "2 To HDD", "4 To HDD", "512 Go SSD · 1 To HDD", "2 x 960 Go SSD", "2 x 1 To SSD"]', 60, '["cat-desktops", "cat-laptops", "cat-servers"]'),
  ('attr-capacity', 'Capacité', 'capacite', 'select', '["8 Go", "16 Go", "32 Go", "64 Go", "128 Go", "256 Go", "512 Go", "1 To", "2 To", "4 To", "6 To", "8 To", "10 To", "12 To", "16 To"]', 70, '["cat-iphones", "cat-multimedia", "cat-smartphones", "cat-storage"]'),
  ('attr-screen', 'Taille d’écran', 'ecran', 'select', '["6,7 pouces", "8,7 pouces", "11 pouces", "12,4 pouces", "13,3 pouces", "13,4 pouces", "13,5 pouces", "14 pouces", "14,5 pouces", "15,1 pouces", "15,3 pouces", "15,6 pouces", "16 pouces", "16,1 pouces", "16,3 pouces", "17,3 pouces", "21,5 pouces", "23,6 pouces", "23,8 pouces", "24 pouces", "24,5 pouces", "27 pouces", "31,5 pouces", "32 pouces", "34 pouces", "43 pouces", "50 pouces", "55 pouces", "65 pouces"]', 80, '["cat-accessories", "cat-accessories-it", "cat-desktops", "cat-iphones", "cat-laptops", "cat-monitors", "cat-multimedia", "cat-smartphones"]'),
  ('attr-gpu', 'Carte graphique', 'carte-graphique', 'select', '["Intégrée", "NVIDIA MX250", "NVIDIA MX330", "NVIDIA MX550", "NVIDIA RTX 2050", "NVIDIA RTX 3050", "NVIDIA RTX 3050 Ti", "NVIDIA RTX 3070", "NVIDIA RTX 4050", "NVIDIA RTX 4060", "NVIDIA RTX 4070", "NVIDIA RTX 5050", "NVIDIA RTX 5060", "NVIDIA RTX 5070", "NVIDIA RTX 5070 Ti", "NVIDIA RTX 5080", "NVIDIA RTX 2000 Ada", "NVIDIA RTX A1000", "NVIDIA RTX PRO 1000", "NVIDIA T1000"]', 90, '["cat-desktops", "cat-laptops"]'),
  ('attr-os', 'Système', 'systeme', 'select', '["Windows 11 Pro", "Windows 11 Famille", "Windows 10 Pro", "Windows 10 Famille", "Windows 10", "Ubuntu", "macOS", "Sans système (FreeDOS)"]', 100, '["cat-desktops", "cat-laptops"]'),
  ('attr-resolution', 'Définition', 'definition', 'select', '["HD", "WXGA", "Full HD", "WUXGA", "WUXGA+", "2,2K", "QHD", "WQXGA", "3K", "4K"]', 110, '["cat-desktops", "cat-laptops", "cat-monitors", "cat-multimedia", "cat-printers"]'),
  ('attr-panel', 'Type de dalle', 'dalle', 'select', '["IPS", "VA", "TN", "OLED"]', 120, '["cat-desktops", "cat-laptops", "cat-monitors"]'),
  ('attr-refresh', 'Fréquence', 'frequence', 'select', '["60 Hz", "75 Hz", "100 Hz", "120 Hz", "144 Hz", "165 Hz", "180 Hz", "240 Hz"]', 130, '["cat-desktops", "cat-laptops", "cat-monitors"]'),
  ('attr-print-tech', 'Technologie', 'technologie', 'select', '["Laser", "Jet d’encre", "Réservoir d’encre", "Matricielle", "Thermique"]', 140, '["cat-printers"]'),
  ('attr-print-color', 'Couleur', 'impression', 'select', '["Couleur", "Noir et blanc"]', 150, '["cat-printers"]'),
  ('attr-print-functions', 'Fonctions', 'fonctions', 'select', '["Impression seule", "Multifonction", "Multifonction avec fax"]', 160, '["cat-printers"]'),
  ('attr-print-format', 'Format papier', 'papier', 'select', '["A4", "A3", "A1", "A0"]', 170, '["cat-printers"]'),
  ('attr-ports', 'Nombre de ports', 'ports', 'select', '["5 ports", "6 ports", "8 ports", "10 ports", "16 ports", "24 ports", "26 ports", "28 ports", "48 ports", "52 ports"]', 180, '["cat-networking"]'),
  ('attr-poe', 'PoE', 'poe', 'select', '["Oui", "Non"]', 190, '["cat-networking"]'),
  ('attr-wifi', 'Norme Wi-Fi', 'wifi', 'select', '["Wi-Fi 4", "Wi-Fi 5", "Wi-Fi 6", "Wi-Fi 6E", "Wi-Fi 7"]', 200, '["cat-networking"]'),
  ('attr-power', 'Puissance', 'puissance', 'select', '["550 VA", "600 VA", "650 VA", "700 VA", "800 VA", "850 VA", "900 VA", "1000 VA", "1200 VA", "1500 VA", "1600 VA", "2200 VA", "3000 VA", "6000 VA", "10000 VA"]', 210, '["cat-ups"]'),
  ('attr-seats', 'Nombre de postes', 'postes', 'select', '["1 poste", "3 postes", "5 postes", "10 postes", "20 postes", "25 postes"]', 220, '["cat-software"]'),
  ('attr-connect', 'Connexion', 'connexion', 'select', '["Wi-Fi", "Ethernet", "USB", "Wi-Fi · USB", "Ethernet · USB", "Wi-Fi · Ethernet", "Wi-Fi · Ethernet · USB", "Sans fil", "Sans fil · Bluetooth", "Filaire", "Filaire · USB", "4G", "5G"]', 230, '["cat-accessories", "cat-accessories-it", "cat-iphones", "cat-multimedia", "cat-printers", "cat-smartphones"]'),
  ('attr-color', 'Couleur du produit', 'couleur', 'select', '["Noir", "Blanc", "Gris", "Argent", "Bleu", "Rose", "Vert", "Violet", "Jaune", "Or", "Cyan", "Magenta", "Cyan clair", "Magenta clair", "Trois couleurs"]', 240, '["cat-accessories", "cat-accessories-it", "cat-iphones", "cat-multimedia", "cat-printers", "cat-smartphones"]'),
  ('attr-warranty', 'Garantie', 'garantie', 'select', '["1 an", "2 ans", "3 ans", "4 ans", "5 ans"]', 250, '["cat-desktops", "cat-laptops", "cat-monitors", "cat-servers"]')
ON CONFLICT DO NOTHING;

-- 3. Valeurs déjà enregistrées sur des produits à l’ancien format, et seulement celles-là.
UPDATE products p SET attributes = p.attributes || c.changes, updated_at = now()
FROM (
  SELECT id, jsonb_strip_nulls(jsonb_build_object(
    'attr-ram', CASE WHEN attributes->>'attr-ram' ~ '^\d+ ?GB$' THEN regexp_replace(attributes->>'attr-ram', ' ?GB$', ' Go') END,
    'attr-storage', CASE WHEN attributes->>'attr-storage' ~ '^\d+ ?[GT]B (SSD|HDD)$' THEN regexp_replace(attributes->>'attr-storage', ' ?([GT])B', ' \1o') END,
    'attr-screen', CASE WHEN attributes->>'attr-screen' ~ '^\d+([.,]\d)? ?"$' THEN replace(regexp_replace(attributes->>'attr-screen', ' ?"$', ' pouces'), '.', ',') END
  )) AS changes
  FROM products WHERE jsonb_typeof(attributes) = 'object'
) c
WHERE c.id = p.id AND c.changes <> '{}'::jsonb;
