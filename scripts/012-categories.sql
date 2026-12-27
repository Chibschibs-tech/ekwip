-- Classement des produits : 279 produits changent de catégorie, 9 catégories sont créées.
--
-- Ce script n’est PAS lancé par « pnpm db:migrate » : c’est une proposition, à relire puis à coller dans la console Neon.
-- Pour garder un produit où il est, supprimer sa ligne dans la liste ci-dessous (la dernière ligne de la liste n’a pas de virgule).
-- Il peut être relancé sans effet : un produit déjà déplacé, ou reclassé depuis à la main, n’est plus touché.
-- Retour en arrière : scripts/012-categories-annuler.sql.
-- Après l’un ou l’autre, la boutique se met à jour en quelques minutes ; enregistrer un produit dans l’administration l’actualise aussitôt.

BEGIN;

INSERT INTO categories (id, name, slug, description, family_id, sort_order, is_active) VALUES
  ('cat-tablets',     'Tablettes',                          'tablettes',                         'Tablettes professionnelles',                                 'fam-telephonie',   2,  true),
  ('cat-consumables', 'Encres, toners et papier',           'encres-toners-papier',              'Consommables pour imprimantes et copieurs',                  'fam-informatique', 4,  true),
  ('cat-scanners',    'Scanners',                           'scanners',                          'Numérisation de documents et de photos',                     'fam-informatique', 4,  true),
  ('cat-input',       'Claviers et souris',                 'claviers-souris',                   'Claviers, souris et ensembles sans fil',                     'fam-informatique', 7,  true),
  ('cat-audio-video', 'Audio et visioconférence',           'audio-visioconference',             'Casques, webcams, enceintes et équipements de réunion',      'fam-informatique', 7,  true),
  ('cat-bags',        'Sacs et sacoches',                   'sacs-sacoches',                     'Sacs à dos et sacoches pour ordinateurs portables',          'fam-informatique', 7,  true),
  ('cat-docks',       'Stations d’accueil et adaptateurs',  'stations-accueil-adaptateurs',      'Stations d’accueil, concentrateurs et adaptateurs USB-C',    'fam-informatique', 7,  true),
  ('cat-components',  'Composants et mémoire',              'composants-memoire',                'Barrettes de mémoire et cartes graphiques',                  'fam-informatique', 8,  true),
  ('cat-projection',  'Vidéoprojection et télévision',      'videoprojection-television',        'Vidéoprojecteurs, écrans de projection et téléviseurs',      'fam-image-son',    11, true)
ON CONFLICT DO NOTHING;

-- Mémoire des déplacements, pour l’annulation et pour ne jamais défaire un classement fait à la main.
CREATE TABLE IF NOT EXISTS category_moves (
  product_id VARCHAR(50) PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  from_category VARCHAR(50) NOT NULL,
  to_category VARCHAR(50) NOT NULL,
  moved_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

WITH plan(sku, de, vers) AS (VALUES
  -- Ordinateurs portables → Claviers et souris (4)
  ('EK-BTQ-0190', 'cat-laptops', 'cat-input'),                -- DELL Clavier KB212-B Quietkey USB Noir - Français (AZERTY)
  ('EK-BTQ-0191', 'cat-laptops', 'cat-input'),                -- DELL SOURIS SANS FIL WM126
  ('EK-BTQ-0192', 'cat-laptops', 'cat-input'),                -- DELL KM3322W CLAVIER ET SOURIS SANS FIL -FRANÇAIS (AZERTY)
  ('EK-BTQ-0193', 'cat-laptops', 'cat-input'),                -- DELL KM5221W PRO WIRELESS KEYBOARD AND MOUSE - FRENCH (AZE
  -- Ordinateurs portables → Sacs et sacoches (5)
  ('EK-BTQ-0194', 'cat-laptops', 'cat-bags'),                 -- DELL EcoLoop ESSENTIAL BRIEFCASE 14-16
  ('EK-BTQ-0195', 'cat-laptops', 'cat-bags'),                 -- DELL ECOLOOP PRO SLIM BRIEFCASE 15 - CC5624S
  ('EK-BTQ-0196', 'cat-laptops', 'cat-bags'),                 -- DELL ECOLOOP URBAN BACKPACK CP4523G
  ('EK-BTQ-0197', 'cat-laptops', 'cat-bags'),                 -- DELL ECOLOOP URBAN BACKPACK CP4523G
  ('EK-BTQ-0198', 'cat-laptops', 'cat-bags'),                 -- DELL ECOLOOP PRO SLIM BACKPACK 14-16 CP5724
  -- Ordinateurs portables → Stations d’accueil et adaptateurs (2)
  ('EK-BTQ-0199', 'cat-laptops', 'cat-docks'),                -- DELL Pro Dock - WD25 2 x DP1.4 / 1 x HDMI 2.1 / 1 port USB
  ('EK-BTQ-0200', 'cat-laptops', 'cat-docks'),                -- DELL Station d’accueil DA305 DELL 6-IN-1 USB-C MULTIPORT M
  -- Ordinateurs de bureau → Écrans et moniteurs (19)
  ('EK-BTQ-0026', 'cat-desktops', 'cat-monitors'),            -- HP S3 Pro 324pf Monitor 60,5 cm (23,8 pouces), IPS, Full H
  ('EK-BTQ-0027', 'cat-desktops', 'cat-monitors'),            -- HP V27i G5 Monitor 68,6 cm (27 pouces), Full HD (1 920 x 1
  ('EK-BTQ-0028', 'cat-desktops', 'cat-monitors'),            -- HP E27 G5 Monitor 68,6 cm (27 pouces), IPS, Full HD (1 920
  ('EK-BTQ-0045', 'cat-desktops', 'cat-monitors'),            -- DELL 22 Monitor – E2222H 21.5", Full HD (1080p) 1920 x 108
  ('EK-BTQ-0046', 'cat-desktops', 'cat-monitors'),            -- DELL 22 Monitor E2225HM 21.5 FHD (1080p) 1920 x 1080, 100
  ('EK-BTQ-0047', 'cat-desktops', 'cat-monitors'),            -- DELL 22'' Monitor – SE2225HM 21.5", Full HD (1080p) 1920 x
  ('EK-BTQ-0048', 'cat-desktops', 'cat-monitors'),            -- DELL 24'' Monitor – SE2425HM 23.8", Full HD (1080p) 1920 x
  ('EK-BTQ-0049', 'cat-desktops', 'cat-monitors'),            -- DELL 24 MONITOR - E2425H 60.47 CM (23.8) , Full HD (1080p)
  ('EK-BTQ-0050', 'cat-desktops', 'cat-monitors'),            -- DELL 24 MONITOR - E2425H 60.47 CM (23.8) , Full HD (1080p)
  ('EK-BTQ-0051', 'cat-desktops', 'cat-monitors'),            -- DELL 27 MONITOR - E2725H 27" Full HD (1080p) 1920 x 1080,
  ('EK-BTQ-0052', 'cat-desktops', 'cat-monitors'),            -- DELL 27 MONITOR - SE2725HM - 68.5CM (27) FULL HD (1080P) 1
  ('EK-BTQ-0053', 'cat-desktops', 'cat-monitors'),            -- DELL MONITOR | P2225H-3Y 54,6CM (21,5") LCD à rétroéclaira
  ('EK-BTQ-0054', 'cat-desktops', 'cat-monitors'),            -- DELL MONITOR | P2425H-3Y 60.5CM (23,8") LCD à rétroéclaira
  ('EK-BTQ-0055', 'cat-desktops', 'cat-monitors'),            -- DELL MONITOR | P2425H-3Y 60.5CM (23,8") LCD à rétroéclaira
  ('EK-BTQ-0056', 'cat-desktops', 'cat-monitors'),            -- DELL MONITOR | P2722H-3Y 68.5CM (27") LCD à rétroéclairage
  ('EK-BTQ-0076', 'cat-desktops', 'cat-monitors'),            -- Lenovo ThinkVision S22i-30 21.5'' Moniteur, IPS,1920X1080,
  ('EK-BTQ-0077', 'cat-desktops', 'cat-monitors'),            -- LENOVO Think vision S24i-30-20 23.8" Monitor, IPS panel ,1
  ('EK-BTQ-0078', 'cat-desktops', 'cat-monitors'),            -- Lenovo ThinkVision S27i-30 27'' Moniteur, FHD WLED, iPS, 1
  ('EK-BTQ-0079', 'cat-desktops', 'cat-monitors'),            -- Lenovo ThinkVision T27i-30 27" Moniteur, FHD WLED, iPS, 19
  -- Écrans et moniteurs → Composants et mémoire (1)
  ('EK-BTQ-0275', 'cat-monitors', 'cat-components'),          -- PALIT VGA GTX1660TI STORMX 6GB GDDR6 NE6166T018J9-161F
  -- Écrans et moniteurs → Claviers et souris (4)
  ('EK-BTQ-0276', 'cat-monitors', 'cat-input'),               -- SPIRIT OF GAMER - XPERT K500 FULL ANTI-GHOSTING - CLAVIER
  ('EK-BTQ-0277', 'cat-monitors', 'cat-input'),               -- SPIRIT OF GAMER - PRO-K8 RETRO-ECLAIRAGE RGB - CLAVIER
  ('EK-BTQ-0278', 'cat-monitors', 'cat-input'),               -- SPIRIT OF GAMER - PRO-M8 - 3500 DPI
  ('EK-BTQ-0279', 'cat-monitors', 'cat-input'),               -- SPIRIT OF GAMER - ELITTE M50 - 4000 DPI
  -- Imprimantes → Encres, toners et papier (47)
  ('EK-BTQ-0348', 'cat-printers', 'cat-consumables'),         -- EPSON 103 ECOTANK BLACK INK BOTTLE
  ('EK-BTQ-0349', 'cat-printers', 'cat-consumables'),         -- EPSON 103 ECOTANK CYAN INK BOTTLE
  ('EK-BTQ-0350', 'cat-printers', 'cat-consumables'),         -- EPSON 103 ECOTANK MAGENTA INK BOTTLE
  ('EK-BTQ-0351', 'cat-printers', 'cat-consumables'),         -- EPSON 103 ECOTANK YELLOW INK BOTTLE
  ('EK-BTQ-0352', 'cat-printers', 'cat-consumables'),         -- EPSON 101 ECOTANK BLACK INK BOTTLE
  ('EK-BTQ-0353', 'cat-printers', 'cat-consumables'),         -- EPSON 101 ECOTANK CYAN INK BOTTLE
  ('EK-BTQ-0354', 'cat-printers', 'cat-consumables'),         -- EPSON 101 ECOTANK MAGENTA INK BOTTLE
  ('EK-BTQ-0355', 'cat-printers', 'cat-consumables'),         -- EPSON 101 ECOTANK YELLOW INK BOTTLE
  ('EK-BTQ-0356', 'cat-printers', 'cat-consumables'),         -- EPSON 112 ECOTANK PIGMENT BLACK INK BOTTLE
  ('EK-BTQ-0357', 'cat-printers', 'cat-consumables'),         -- EPSON 112 ECOTANK PIGMENT CYAN INK BOTTLE
  ('EK-BTQ-0358', 'cat-printers', 'cat-consumables'),         -- EPSON 112 ECOTANK PIGMENT MAGENTA INK BOTTLE
  ('EK-BTQ-0359', 'cat-printers', 'cat-consumables'),         -- EPSON 112 ECOTANK PIGMENT YELLOW INK BOTTLE
  ('EK-BTQ-0360', 'cat-printers', 'cat-consumables'),         -- EPSON BOUTEILLE ENCRE NOIRE 70ML
  ('EK-BTQ-0361', 'cat-printers', 'cat-consumables'),         -- EPSON BOUTEILLE ECRAN CYAN 70ML
  ('EK-BTQ-0362', 'cat-printers', 'cat-consumables'),         -- EPSON BOUTEILLE ENCRE MAGENTA 70ML
  ('EK-BTQ-0363', 'cat-printers', 'cat-consumables'),         -- EPSON BOUTEILLE ENCRE YELLOW 70ML
  ('EK-BTQ-0364', 'cat-printers', 'cat-consumables'),         -- EPSON BOUTEILLE D'ENCRE NOIRE
  ('EK-BTQ-0365', 'cat-printers', 'cat-consumables'),         -- EPSON BOUTEILLE D'ENCRE EPSON 673 CYAN
  ('EK-BTQ-0366', 'cat-printers', 'cat-consumables'),         -- EPSON BOUTEILLE D'ENCRE EPSON 673 MAGENTA
  ('EK-BTQ-0367', 'cat-printers', 'cat-consumables'),         -- EPSON BOUTEILLE D'ENCRE EPSON 673 YELLOW
  ('EK-BTQ-0368', 'cat-printers', 'cat-consumables'),         -- EPSON BOUTEILLE D'ENCRE EPSON 673 CYAN CLAIR
  ('EK-BTQ-0369', 'cat-printers', 'cat-consumables'),         -- EPSON BOUTEILLE D'ENCRE EPSON 673 MAGENTA CLAIR
  ('EK-BTQ-0387', 'cat-printers', 'cat-consumables'),         -- CANON TONER BLACK CRG 057
  ('EK-BTQ-0390', 'cat-printers', 'cat-consumables'),         -- CANON TONER BLACK CRG 070
  ('EK-BTQ-0391', 'cat-printers', 'cat-consumables'),         -- CANON TONER CRG 067 YELLOW
  ('EK-BTQ-0392', 'cat-printers', 'cat-consumables'),         -- CANON TONER CRG 067 MAGENTA
  ('EK-BTQ-0393', 'cat-printers', 'cat-consumables'),         -- CANON TONER CRG 067 CYAN
  ('EK-BTQ-0394', 'cat-printers', 'cat-consumables'),         -- CANON TONER CRG 067 BLACK
  ('EK-BTQ-0395', 'cat-printers', 'cat-consumables'),         -- CANON INK GI-41 PGBK
  ('EK-BTQ-0396', 'cat-printers', 'cat-consumables'),         -- CANON INK GI-41 C
  ('EK-BTQ-0397', 'cat-printers', 'cat-consumables'),         -- CANON INK GI-41 M
  ('EK-BTQ-0398', 'cat-printers', 'cat-consumables'),         -- CANON INK GI-41 Y
  ('EK-BTQ-0399', 'cat-printers', 'cat-consumables'),         -- CANON INK GI-490 BK EMB Cartouche Black
  ('EK-BTQ-0400', 'cat-printers', 'cat-consumables'),         -- CANON INK GI-490 C EMB Cartouche Cyan
  ('EK-BTQ-0401', 'cat-printers', 'cat-consumables'),         -- CANON INK GI-490 M EMB Cartouche Magenta
  ('EK-BTQ-0402', 'cat-printers', 'cat-consumables'),         -- CANON INK GI-490 Y EMB Cartouche Yellow
  ('EK-BTQ-0403', 'cat-printers', 'cat-consumables'),         -- CANON PG-445 EMB Cartouche Black
  ('EK-BTQ-0404', 'cat-printers', 'cat-consumables'),         -- CANON CL-446 EMB Cartouche Couleur
  ('EK-BTQ-0405', 'cat-printers', 'cat-consumables'),         -- CANON C-EXV 42 Toner Black
  ('EK-BTQ-0409', 'cat-printers', 'cat-consumables'),         -- CANON TONER BL POUR IR 2425I-C-EXV 60 BLACK TONER - YIELD:
  ('EK-BTQ-0411', 'cat-printers', 'cat-consumables'),         -- CANON C-EXV 67 TONER BK EUR (Yield: 33,000 pages)
  ('EK-BTQ-0413', 'cat-printers', 'cat-consumables'),         -- CANON C-EXV 53 Toner Black- Yield:42,100 pages
  ('EK-BTQ-0414', 'cat-printers', 'cat-consumables'),         -- CANON C-EXV 54 Toner Cyan- Yield:15500 pages
  ('EK-BTQ-0415', 'cat-printers', 'cat-consumables'),         -- CANON C-EXV 54 Toner Magenta- Yield:15500 pages
  ('EK-BTQ-0416', 'cat-printers', 'cat-consumables'),         -- CANON C-EXV 54 Toner Yellow- Yield:15500 pages
  ('EK-BTQ-0417', 'cat-printers', 'cat-consumables'),         -- CANON C-EXV59 Toner Black- Yield:30000 pages
  ('EK-BTQ-0418', 'cat-printers', 'cat-consumables'),         -- CANON PAPIER LASER A4, 500 FEUILLES 80G MULTI OFFICE
  -- Imprimantes → Scanners (11)
  ('EK-BTQ-0331', 'cat-printers', 'cat-scanners'),            -- HP SCANNER SCANJET PRO 2000 S2 35 PPM/70 IPM - Recto-verso
  ('EK-BTQ-0332', 'cat-printers', 'cat-scanners'),            -- HP SCANNER SCANJET PRO 3000 S4 - Scanner à 40 PPM/80 IPM -
  ('EK-BTQ-0333', 'cat-printers', 'cat-scanners'),            -- HP SCANNER SCANJET PRO 2600 F1, à plat avec chargeur autom
  ('EK-BTQ-0334', 'cat-printers', 'cat-scanners'),            -- HP SCANNER SCANJET PRO 3600 F1, à plat avec chargeur autom
  ('EK-BTQ-0370', 'cat-printers', 'cat-scanners'),            -- EPSON Perfection V39II Scanner de photos et documents à pl
  ('EK-BTQ-0371', 'cat-printers', 'cat-scanners'),            -- EPSON WorkForce DS-1630 à plat avec chargeur automatique d
  ('EK-BTQ-0372', 'cat-printers', 'cat-scanners'),            -- EPSON WorkForce DS-1660W à plat avec chargeur automatique
  ('EK-BTQ-0373', 'cat-printers', 'cat-scanners'),            -- EPSON WorkForce DS-730N Scanner à défilement, Recto-verso
  ('EK-BTQ-0419', 'cat-printers', 'cat-scanners'),            -- CANON Scanner Lide 300, Scanner à plat A4, 2400*4800 dpi,
  ('EK-BTQ-0420', 'cat-printers', 'cat-scanners'),            -- CANON SCANNER AVEC CHARGEUR imageFORMULA DR-F120, Scanner
  ('EK-BTQ-0421', 'cat-printers', 'cat-scanners'),            -- CANON SCANNER AVEC CHARGEUR imageFORMULA DR-C225 II, Scann
  -- Imprimantes → Vidéoprojection et télévision (12)
  ('EK-BTQ-0374', 'cat-printers', 'cat-projection'),          -- EPSON EB-W49 3800 Lumens, WXGA, 1280 x 800, 16:10, contras
  ('EK-BTQ-0375', 'cat-printers', 'cat-projection'),          -- EPSON EB-982W 4200 Lumens, WXGA, 1280 x 800, 16:10, contra
  ('EK-BTQ-0376', 'cat-printers', 'cat-projection'),          -- EPSON MODULE WIFI EB-S31/X31
  ('EK-BTQ-0377', 'cat-printers', 'cat-projection'),          -- EPSON EB-FH52 3LCD, FULL HD 1920 X 1200, 16:10 ,4000 LUMEN
  ('EK-BTQ-0378', 'cat-printers', 'cat-projection'),          -- EPSON EB-FH52 3LCD, FULL HD 1920 X 1200, 16:10 ,4000 LUMEN
  ('EK-BTQ-0379', 'cat-printers', 'cat-projection'),          -- EPSON EB-2250u WUXGA (1920 x 1200), 16:10, 5.000 lumen- 3.
  ('EK-BTQ-0380', 'cat-printers', 'cat-projection'),          -- EYEPLAY MURAL MANUEL SCREEN 180*180
  ('EK-BTQ-0381', 'cat-printers', 'cat-projection'),          -- EYEPLAY TRIPOD SCREEN 180*180
  ('EK-BTQ-0382', 'cat-printers', 'cat-projection'),          -- EYEPLAY MANUAL SCREEN SELF LOCKING 200*200
  ('EK-BTQ-0383', 'cat-printers', 'cat-projection'),          -- EYEPLAY ELECTRIC SCREEN ( SYN MOTOR, WITH REMOTE CONTROL)
  ('EK-BTQ-0384', 'cat-printers', 'cat-projection'),          -- EYEPLAY POINTEUR LASER EPP-22B
  ('EK-BTQ-0385', 'cat-printers', 'cat-projection'),          -- EYE PLAY SUPPORT PLAFOND POUR VIDEOPROJECTEUR
  -- Accessoires → Réseau (1)
  ('EK-BTQ-0723', 'cat-accessories', 'cat-networking'),       -- Xiaomi Mi Router 4C (DVB4231GL) 300Mbps Wireless Router, 6
  -- Accessoires → Claviers et souris (58)
  ('EK-BTQ-0607', 'cat-accessories', 'cat-input'),            -- HP 150 WRD Mouse - Black
  ('EK-BTQ-0608', 'cat-accessories', 'cat-input'),            -- HP 200 Wireless Mouse - Black
  ('EK-BTQ-0609', 'cat-accessories', 'cat-input'),            -- HP 220 Wireless Mouse - SNW
  ('EK-BTQ-0610', 'cat-accessories', 'cat-input'),            -- HP Z3700 Dual Wireless Mouse - Black
  ('EK-BTQ-0611', 'cat-accessories', 'cat-input'),            -- HP 690 Mouse Wireless rechargeable - BLACK
  ('EK-BTQ-0612', 'cat-accessories', 'cat-input'),            -- HP 710 RECHBL Silent BLK Bluetooth Mouse - BLACK
  ('EK-BTQ-0613', 'cat-accessories', 'cat-input'),            -- HP 150 Mouse and Keyboard Combo Set French - Black
  ('EK-BTQ-0614', 'cat-accessories', 'cat-input'),            -- HP Pavilion 200 Keyboard and Mouse Combo Set French - Blac
  ('EK-BTQ-0615', 'cat-accessories', 'cat-input'),            -- HP 330 Wireless Mouse & Keyboard Combo Set French - Black
  ('EK-BTQ-0616', 'cat-accessories', 'cat-input'),            -- HP 650 Wireless Keyboard and Mouse Combo Set French - Blac
  ('EK-BTQ-0617', 'cat-accessories', 'cat-input'),            -- HP 650 Wireless Keyboard and Mouse Combo Set French - WIHT
  ('EK-BTQ-0618', 'cat-accessories', 'cat-input'),            -- HP GAMING MOUSE X220
  ('EK-BTQ-0619', 'cat-accessories', 'cat-input'),            -- HP PAVILION GAMING MOUSE 300
  ('EK-BTQ-0620', 'cat-accessories', 'cat-input'),            -- HP PAVILION GAMING MOUSE 200
  ('EK-BTQ-0625', 'cat-accessories', 'cat-input'),            -- LOGITECH SOURIS 3D Série Ergo LIFT BLUTOOTH VERTICAL ERGON
  ('EK-BTQ-0626', 'cat-accessories', 'cat-input'),            -- LOGITECH SOURIS 3D Série Ergo LIFT BLUTOOTH VERTICAL ERGON
  ('EK-BTQ-0627', 'cat-accessories', 'cat-input'),            -- LOGITECH SOURIS 3D Série Ergo LIFT BLUTOOTH VERTICAL ERGON
  ('EK-BTQ-0628', 'cat-accessories', 'cat-input'),            -- LOGITECH SOURIS 3D Série Master MX ANYWHERE 3S GRAPHITE 2.
  ('EK-BTQ-0629', 'cat-accessories', 'cat-input'),            -- LOGITECH SOURIS Ergo S Advanced Wireless Trackball - GRAPH
  ('EK-BTQ-0630', 'cat-accessories', 'cat-input'),            -- LOGITECH SOURIS MX MASTER 3S BLUETOOTH MOUSE-PALE
  ('EK-BTQ-0631', 'cat-accessories', 'cat-input'),            -- LOGITECH SOURIS MX MASTER 3S PERFORMANCE WIRELESS MOUSE
  ('EK-BTQ-0632', 'cat-accessories', 'cat-input'),            -- LOGITECH CLAVIER MX KEYS PLUS ADVANCED WIRELESS ILLUMINATE
  ('EK-BTQ-0633', 'cat-accessories', 'cat-input'),            -- LOGITECH Mouse M170 (Mouton-Boa)
  ('EK-BTQ-0634', 'cat-accessories', 'cat-input'),            -- LOGITECH Mouse M171 (Wireless Mouse - BLACK)
  ('EK-BTQ-0635', 'cat-accessories', 'cat-input'),            -- LOGITECH Mouse M171 (Wireless Mouse - ROSE)
  ('EK-BTQ-0636', 'cat-accessories', 'cat-input'),            -- LOGITECH Mouse M171 (Wireless Mouse - WHITE)
  ('EK-BTQ-0637', 'cat-accessories', 'cat-input'),            -- LOGITECH Wireless Mouse M185 GRISE
  ('EK-BTQ-0638', 'cat-accessories', 'cat-input'),            -- LOGITECH Wireless Mouse M185 BLUE - EWR2
  ('EK-BTQ-0639', 'cat-accessories', 'cat-input'),            -- LOGITECH M190 Full-size wireless mouse - 2.4GHZ - N/A - EM
  ('EK-BTQ-0640', 'cat-accessories', 'cat-input'),            -- LOGITECH M190 Full-size wireless mouse - 2.4GHZ - N/A - EM
  ('EK-BTQ-0641', 'cat-accessories', 'cat-input'),            -- LOGITECH Bluetooth Mouse M240 SILENT- GRAPHITE - SILENT
  ('EK-BTQ-0642', 'cat-accessories', 'cat-input'),            -- LOGITECH Bluetooth Mouse M240 SILENT- OFF WHITE - 2.4GHZ/B
  ('EK-BTQ-0643', 'cat-accessories', 'cat-input'),            -- LOGITECH G102 LIGHTSYNC GAMING MOUSE - BLACK - EER
  ('EK-BTQ-0644', 'cat-accessories', 'cat-input'),            -- LOGITECH G102 LIGHTSYNC GAMING MOUSE - BLACK - EER
  ('EK-BTQ-0645', 'cat-accessories', 'cat-input'),            -- LOGITECH Signature M650 Wireless Mouse - GRAPHITE - BT - N
  ('EK-BTQ-0646', 'cat-accessories', 'cat-input'),            -- LOGITECH CLAVIER K120 AZERTY
  ('EK-BTQ-0647', 'cat-accessories', 'cat-input'),            -- LOGITECH CLAVIER Pebble Keys 2 K380s TONAL WHITE - FRA - B
  ('EK-BTQ-0648', 'cat-accessories', 'cat-input'),            -- LOGITECH Wireless Combo MK220 N/A
  ('EK-BTQ-0649', 'cat-accessories', 'cat-input'),            -- LOGITECH COMBO Pebble 2 Combo Clavier et souris sans fil B
  ('EK-BTQ-0650', 'cat-accessories', 'cat-input'),            -- LOGITECH COMBO Pebble 2 Combo Clavier et souris sans fil N
  ('EK-BTQ-0651', 'cat-accessories', 'cat-input'),            -- LOGITECH Desktop MK120, French
  ('EK-BTQ-0652', 'cat-accessories', 'cat-input'),            -- LOGITECH Wireless Touch Keyboard k400,Fr
  ('EK-BTQ-0653', 'cat-accessories', 'cat-input'),            -- LOGITECH MK235 WIRELESS KEYBOARD AND MOUSE - GREYFRA - 2.4
  ('EK-BTQ-0654', 'cat-accessories', 'cat-input'),            -- LOGITECH Clavier sans fil - Pebble Keys 2 K380s - Bluetoot
  ('EK-BTQ-0655', 'cat-accessories', 'cat-input'),            -- LOGITECH Ensemble clavier et souris sans fil ultra-fin MK4
  ('EK-BTQ-0656', 'cat-accessories', 'cat-input'),            -- LOGITECH Wireless Desktop MK270 French layout
  ('EK-BTQ-0657', 'cat-accessories', 'cat-input'),            -- LOGITECH MX MASTER 3S PERFORMANCE WIRELESS MOUSE
  ('EK-BTQ-0684', 'cat-accessories', 'cat-input'),            -- LENOVO Souris sans fil USB Lenovo 150 Noir
  ('EK-BTQ-0685', 'cat-accessories', 'cat-input'),            -- LENOVO Souris sans fil USB Essential Compact
  ('EK-BTQ-0686', 'cat-accessories', 'cat-input'),            -- LENOVO Souris professionnelle rechargeable Bluetooth
  ('EK-BTQ-0687', 'cat-accessories', 'cat-input'),            -- LENOVO Souris sans fil USB-C Lenovo Go
  ('EK-BTQ-0688', 'cat-accessories', 'cat-input'),            -- LENOVO Combiné Essential Clavier et Souris sans fil Gen2 -
  ('EK-BTQ-0695', 'cat-accessories', 'cat-input'),            -- UGREEN Souris sans fil 2,4Ghz/10M GRIS Noir
  ('EK-BTQ-0696', 'cat-accessories', 'cat-input'),            -- UGREEN Souris sans fil 2,4Ghz/10M GRIS Clair
  ('EK-BTQ-0697', 'cat-accessories', 'cat-input'),            -- UGREEN Souris sans fil Design Egr 2,4 GHZ/15M Noir
  ('EK-BTQ-0698', 'cat-accessories', 'cat-input'),            -- UGREEN Souris sans fil Design Egr 2,4 GHZ/15M Bleu
  ('EK-BTQ-0699', 'cat-accessories', 'cat-input'),            -- UGREEN Souris sans fil Design Egr 2,4 GHZ & BT5.0 15M
  ('EK-BTQ-0721', 'cat-accessories', 'cat-input'),            -- MSI SOURIS AVEC FIL LOOT BOX
  -- Accessoires → Audio et visioconférence (34)
  ('EK-BTQ-0621', 'cat-accessories', 'cat-audio-video'),      -- HP PAVILION GAMING HEADSET 400
  ('EK-BTQ-0622', 'cat-accessories', 'cat-audio-video'),      -- HP 500 Over-Ear Wireless Bluetooth® Headset - Black
  ('EK-BTQ-0661', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH C270 WEBCAM HD MICROPHONE INTÉGRÉ USB 2.0.
  ('EK-BTQ-0662', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH WEBCAM Brio 100 Full HD - GRAPHITE - USB
  ('EK-BTQ-0663', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH WEBCAM Brio 100 Full HD - OFF-WHITE - USB
  ('EK-BTQ-0664', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH WEBCAM C920 Pro Stream Webcam - N/A - USB - N/A -
  ('EK-BTQ-0665', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH WEBCAM C922 Pro HD Pro Webcam - N/A - USB - N/A -
  ('EK-BTQ-0666', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH Group HD ConferenceCam
  ('EK-BTQ-0667', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH Rally (1xCamera, 1xSpeaker, 1xMic, Table & Displa
  ('EK-BTQ-0668', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH H111 STEREO HEADSET
  ('EK-BTQ-0669', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH Haut-parleurs stéréo S150 - BLACK - USB - N/A - W
  ('EK-BTQ-0670', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH Haut-parleurs stéréo Z150 noir
  ('EK-BTQ-0671', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH USB Headset H540
  ('EK-BTQ-0672', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH USB Headset H340 - BLACK - USB
  ('EK-BTQ-0673', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH USB Headset H390 - BLACK - USB
  ('EK-BTQ-0674', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH Corded Headset H390 - WHITE - USB
  ('EK-BTQ-0675', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH Corded Headset H390 - ROSE - USB
  ('EK-BTQ-0676', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH Z313 Speaker System 2.1 - Black - 3.5 MM
  ('EK-BTQ-0677', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH 300 Casque ZONE 300 BLACK BT
  ('EK-BTQ-0678', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH 300 Casque ZONE 300 WHITE BT
  ('EK-BTQ-0679', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH 100 Casque ZONE VIBE 100 GRAPHIT
  ('EK-BTQ-0680', 'cat-accessories', 'cat-audio-video'),      -- LOGITECH Z207 BLUETOOTH STEREO SPEAKERS-BLACK
  ('EK-BTQ-0689', 'cat-accessories', 'cat-audio-video'),      -- LENOVO Wireless Stereo Headset
  ('EK-BTQ-0709', 'cat-accessories', 'cat-audio-video'),      -- JBL Ecouteurs T130 NC TWS – Bleu
  ('EK-BTQ-0710', 'cat-accessories', 'cat-audio-video'),      -- JBL Reflect Mini NC | Écouteurs étanches sans fil /Réducti
  ('EK-BTQ-0711', 'cat-accessories', 'cat-audio-video'),      -- JABRA CASQUE EVOLVE 20 UC DUO USB
  ('EK-BTQ-0712', 'cat-accessories', 'cat-audio-video'),      -- JABRA CASQUE EVOLVE 40 UC - FILAIRE - STÉRÉO
  ('EK-BTQ-0713', 'cat-accessories', 'cat-audio-video'),      -- JABRA CASQUE EVOLVE2 40 SE - FILAIRE - STÉRÉO
  ('EK-BTQ-0714', 'cat-accessories', 'cat-audio-video'),      -- JABRA CASQUE EVOLVE 65 SE+ LINK380A MS STEREO
  ('EK-BTQ-0715', 'cat-accessories', 'cat-audio-video'),      -- JABRA CASQUE EVOLVE 65 TE+ USB-AMS STEREO
  ('EK-BTQ-0717', 'cat-accessories', 'cat-audio-video'),      -- JABRA CASQUE EVOLVE 75 + LINK380C MS STEREO BLACK
  ('EK-BTQ-0718', 'cat-accessories', 'cat-audio-video'),      -- JABRA Speak 510 Haut-parleur Main Libre - USB - Microphone
  ('EK-BTQ-0720', 'cat-accessories', 'cat-audio-video'),      -- MSI CASQUE GAMER LOOT BOX NOIR
  ('EK-BTQ-0722', 'cat-accessories', 'cat-audio-video'),      -- AXTEL Casque téléphonique M2 DUO QD
  -- Accessoires → Sacs et sacoches (22)
  ('EK-BTQ-0593', 'cat-accessories', 'cat-bags'),             -- PORT DESIGN BELIZE 14 /15,6
  ('EK-BTQ-0594', 'cat-accessories', 'cat-bags'),             -- PORT DESIGN COURCHEVEL TL 15,6
  ('EK-BTQ-0595', 'cat-accessories', 'cat-bags'),             -- PORT DESIGN FIRENZE TL 15,6 BLACK EU
  ('EK-BTQ-0596', 'cat-accessories', 'cat-bags'),             -- PORT DESIGN BACK PACK TORINO II 14/15.6 GREY
  ('EK-BTQ-0597', 'cat-accessories', 'cat-bags'),             -- PORT DESIGN BACK PACK YOSEMITE ECO XL 15P
  ('EK-BTQ-0598', 'cat-accessories', 'cat-bags'),             -- HP 15,6 " Prelude Topload - Dark Grey
  ('EK-BTQ-0599', 'cat-accessories', 'cat-bags'),             -- HP 15,6 " Professional Topload - Black
  ('EK-BTQ-0600', 'cat-accessories', 'cat-bags'),             -- HP 15,6 " Renew Travel Topload - Black/Grey
  ('EK-BTQ-0601', 'cat-accessories', 'cat-bags'),             -- HP 14 " Prof Laptop Bag
  ('EK-BTQ-0602', 'cat-accessories', 'cat-bags'),             -- HP 15,6 " Prelude BACKPACK
  ('EK-BTQ-0603', 'cat-accessories', 'cat-bags'),             -- HP 15,6 " Prelude BACKPACK
  ('EK-BTQ-0604', 'cat-accessories', 'cat-bags'),             -- HP 15,6 " Prelude Pro BACKPACK
  ('EK-BTQ-0605', 'cat-accessories', 'cat-bags'),             -- HP 15,6 " Backpack PRELUDE PRO RECYCLE
  ('EK-BTQ-0606', 'cat-accessories', 'cat-bags'),             -- HP 15,6 " Backpack Rnw Trvl
  ('EK-BTQ-0681', 'cat-accessories', 'cat-bags'),             -- LENOVO SACOCHE 15.6-INCH LAPTOP CASUAL TOPLOADER B210
  ('EK-BTQ-0682', 'cat-accessories', 'cat-bags'),             -- LENOVO SACOCHE 15.6-INCH LAPTOP CASUAL TOPLOADER T210 BLAC
  ('EK-BTQ-0683', 'cat-accessories', 'cat-bags'),             -- LENOVO Sac à dos Casual Eco Lenovo B210 16"
  ('EK-BTQ-0691', 'cat-accessories', 'cat-bags'),             -- UGREEN Sacoche PC PORTABLE 13 to 13,9
  ('EK-BTQ-0692', 'cat-accessories', 'cat-bags'),             -- UGREEN Sacoche PC PORTABLE 14 to 14,9
  ('EK-BTQ-0693', 'cat-accessories', 'cat-bags'),             -- UGREEN Sacoche PC PORTABLE 15 to 15,9
  ('EK-BTQ-0694', 'cat-accessories', 'cat-bags'),             -- UGREEN Sacoche PC PORTABLE 15,6
  ('EK-BTQ-0708', 'cat-accessories', 'cat-bags'),             -- DELL EcoLoop ESSENTIAL BRIEFCASE 14-16
  -- Accessoires → Stations d’accueil et adaptateurs (11)
  ('EK-BTQ-0623', 'cat-accessories', 'cat-docks'),            -- HP USB-C to RJ45 Adapter G2 EURO 4Z534AA#ABB
  ('EK-BTQ-0624', 'cat-accessories', 'cat-docks'),            -- HP USB-C - Univ USB-C Multiport Hub EURO 50H98AA#ABB
  ('EK-BTQ-0690', 'cat-accessories', 'cat-docks'),            -- LENOVO Station d'accueil de voyage USB-C pour deux écrans
  ('EK-BTQ-0701', 'cat-accessories', 'cat-docks'),            -- UGREEN Adap Aluminium USB-C to RJ45 GRIS
  ('EK-BTQ-0702', 'cat-accessories', 'cat-docks'),            -- UGREEN Convertisseur USB 3.0 to HDMI+VGA
  ('EK-BTQ-0703', 'cat-accessories', 'cat-docks'),            -- UGREEN Station d'accueil USB-C 5 en 1
  ('EK-BTQ-0704', 'cat-accessories', 'cat-docks'),            -- UGREEN Station d'accueil USB-C 6 en 1
  ('EK-BTQ-0705', 'cat-accessories', 'cat-docks'),            -- UGREEN Station d'accueil USB-C 7 en 1 (HDMI 4K)
  ('EK-BTQ-0706', 'cat-accessories', 'cat-docks'),            -- UGREEN Station d'accueil USB-C 9 en 1
  ('EK-BTQ-0707', 'cat-accessories', 'cat-docks'),            -- UGREEN Station d'accueil USB-C 10 en 1
  ('EK-BTQ-0719', 'cat-accessories', 'cat-docks'),            -- DELL 6-IN-1 USB-C MULTIPORT ADAPTER- DA305 / 2 ports USB-A
  -- Stockage → Composants et mémoire (7)
  ('EK-BTQ-0545', 'cat-storage', 'cat-components'),           -- SILICON POWER DDR4 16GB -3200MHZ UDIMM
  ('EK-BTQ-0546', 'cat-storage', 'cat-components'),           -- SILICON POWER DDR4 32GB -3200MHZ UDIMM
  ('EK-BTQ-0547', 'cat-storage', 'cat-components'),           -- SILICON POWER DDR5 16GB -5600MHZ CL6 UDIMM
  ('EK-BTQ-0548', 'cat-storage', 'cat-components'),           -- LEXAR DDR5 8GO-5600 UDIMM LEXAR LD5U08G56C46ST-BGS
  ('EK-BTQ-0549', 'cat-storage', 'cat-components'),           -- LEXAR DDR4 8GB U-DIMM 3200
  ('EK-BTQ-0550', 'cat-storage', 'cat-components'),           -- LEXAR DDR4 32GB U-DIMM 3200
  ('EK-BTQ-0551', 'cat-storage', 'cat-components'),           -- TEAM ELITE DDR5 32GB -5600MHZ UDIMM
  -- Multimédia → Écrans et moniteurs (3)
  ('EK-BTQ-0590', 'cat-multimedia', 'cat-monitors'),          -- SAMSUNG 27" Essential Monitor S3 S31C Flat Full HD 27P, Fu
  ('EK-BTQ-0591', 'cat-multimedia', 'cat-monitors'),          -- SAMSUNG 24" Flat Série 3 Full HD 24P, Full HD 1920 x 1080,
  ('EK-BTQ-0592', 'cat-multimedia', 'cat-monitors'),          -- SAMSUNG 27" FLAT SMART Série 5 Full HD 27P, Full HD 1920 x
  -- Multimédia → Smartphones (23)
  ('EK-BTQ-0552', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A07 6,7" Dual-SIM 4 GB + 64 GB Black
  ('EK-BTQ-0553', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A07 6,7" Dual-SIM 4 GB + 64 GB Green
  ('EK-BTQ-0554', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A07 6,7" Dual-SIM 4 GB + 64 GB Light Vi
  ('EK-BTQ-0555', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A07 6,7" Dual-SIM 4 GB + 128 GB Black
  ('EK-BTQ-0556', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A07 6,7" Dual-SIM 4 GB + 128 GB Green
  ('EK-BTQ-0557', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A07 6,7" Dual-SIM 4 GB + 128 GB Light V
  ('EK-BTQ-0558', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A07 6,7" Dual-SIM 6 GB + 128 GB Black
  ('EK-BTQ-0559', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A07 6,7" Dual-SIM 6 GB + 128 GB Green
  ('EK-BTQ-0560', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A07 6,7" Dual-SIM 6 GB + 128 GB Light V
  ('EK-BTQ-0561', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A17 6,7" Dual-SIM 4G 4Go+128 50.0 MP +
  ('EK-BTQ-0562', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A17 6,7" Dual-SIM 4G 4Go+128 50.0 MP +
  ('EK-BTQ-0563', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A17 6,7" Dual-SIM 4G 4Go+128 50.0 MP +
  ('EK-BTQ-0564', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A17 6,7" Dual-SIM 4G 6Go+128 50.0 MP +
  ('EK-BTQ-0565', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A17 6,7" Dual-SIM 4G 4Go+128 50.0 MP +
  ('EK-BTQ-0566', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A17 6,7" Dual-SIM 4G 4Go+128 50.0 MP +
  ('EK-BTQ-0567', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A26 6,7" FHD Dual-SIM 5G 8Go+256 50.0 M
  ('EK-BTQ-0568', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A36 6,7" FHD Dual-SIM 5G 8Go+128 50.0 M
  ('EK-BTQ-0569', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A36 6,7" FHD Dual-SIM 5G 8Go+256 50.0 M
  ('EK-BTQ-0570', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A55 6,7" FHD+ Dual-SIM 5G 8Go+256Go, An
  ('EK-BTQ-0571', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A56 6,7" FHD+ Dual-SIM 5G 8Go+256Go, An
  ('EK-BTQ-0572', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A56 6,7" FHD+ Dual-SIM 5G 8Go+256Go, An
  ('EK-BTQ-0573', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A56 6,7" FHD+ Dual-SIM 5G 8Go+256Go, An
  ('EK-BTQ-0574', 'cat-multimedia', 'cat-smartphones'),       -- SAMSUNG Smartphone A56 6,7" FHD+ Dual-SIM 5G 8Go+256Go, An
  -- Multimédia → Tablettes (13)
  ('EK-BTQ-0575', 'cat-multimedia', 'cat-tablets'),           -- SAMSUNG TAB A9 lite 8,7" 4Go Octa Core 64Go Android 4G 2Mp
  ('EK-BTQ-0576', 'cat-multimedia', 'cat-tablets'),           -- SAMSUNG TAB A9 lite 8,7" 4Go Octa Core 64Go Android 4G 2Mp
  ('EK-BTQ-0577', 'cat-multimedia', 'cat-tablets'),           -- SAMSUNG TAB A9 lite 8,7" 4Go Octa Core 64Go Android 4G 2Mp
  ('EK-BTQ-0578', 'cat-multimedia', 'cat-tablets'),           -- SAMSUNG TAB A9 lite 8,7" 8Go Octa Core 128Go Android 4G 2M
  ('EK-BTQ-0579', 'cat-multimedia', 'cat-tablets'),           -- SAMSUNG TAB A9 lite 8,7" 8Go Octa Core 128Go Android 4G 2M
  ('EK-BTQ-0580', 'cat-multimedia', 'cat-tablets'),           -- SAMSUNG TAB A9 lite 8,7" 8Go Octa Core 128Go Android 4G 2M
  ('EK-BTQ-0581', 'cat-multimedia', 'cat-tablets'),           -- SAMSUNG TAB A9+ 5G 11" 4Go Octa Core 64Go Android 5G 5Mpx
  ('EK-BTQ-0582', 'cat-multimedia', 'cat-tablets'),           -- SAMSUNG TAB A9+ 5G 11" 4Go Octa Core 64Go Android 5G 5Mpx
  ('EK-BTQ-0583', 'cat-multimedia', 'cat-tablets'),           -- SAMSUNG TAB A9+ 5G 11" 8Go Octa Core 128Go Android 5G 5Mpx
  ('EK-BTQ-0584', 'cat-multimedia', 'cat-tablets'),           -- SAMSUNG TAB A9+ 5G 11" 8Go Octa Core 128Go Android 5G 5Mpx
  ('EK-BTQ-0585', 'cat-multimedia', 'cat-tablets'),           -- SAMSUNG TAB A9+ 5G 11" 8Go Octa Core 128Go Android 5G 5Mpx
  ('EK-BTQ-0586', 'cat-multimedia', 'cat-tablets'),           -- SAMSUNG TAB S8 PLUS 12,4" 8Go Octa Core 256Go Android 5G 1
  ('EK-BTQ-0587', 'cat-multimedia', 'cat-tablets'),           -- SAMSUNG TAB S8 PLUS 12,4" 8Go Octa Core 256Go Android 5G 1
  -- Multimédia → Vidéoprojection et télévision (2)
  ('EK-BTQ-0588', 'cat-multimedia', 'cat-projection'),        -- LEADER LE50UHD5075 UHD SMART 50'' LED 4K UHD TV (127 cm),
  ('EK-BTQ-0589', 'cat-multimedia', 'cat-projection')         -- LEADER LE55UHD5575 UHD SMART 55'' LED 4K UHD TV (139 cm),
), deplaces AS (
  UPDATE products p SET category_id = plan.vers, updated_at = now() FROM plan
  WHERE p.sku = plan.sku AND p.category_id = plan.de
    AND EXISTS (SELECT 1 FROM categories c WHERE c.id = plan.vers)
    AND NOT EXISTS (SELECT 1 FROM category_moves m WHERE m.product_id = p.id)
  RETURNING p.id, plan.de, plan.vers
)
INSERT INTO category_moves (product_id, from_category, to_category) SELECT id, de, vers FROM deplaces;

-- Filtres des catégories créées ici ; ceux des autres, « Smartphones » compris, viennent du script 009. Un filtre sans liste de catégories vaut déjà pour toutes : il n’est pas modifié.
WITH filtres(id, liste) AS (VALUES
  ('attr-product-type', '["cat-consumables","cat-input","cat-audio-video","cat-bags","cat-docks","cat-components","cat-projection"]'::jsonb),
  ('attr-color',        '["cat-tablets","cat-input","cat-audio-video","cat-bags"]'),
  ('attr-ram',          '["cat-tablets"]'),
  ('attr-screen',       '["cat-tablets"]'),
  ('attr-capacity',     '["cat-tablets","cat-components"]'),
  ('attr-connect',      '["cat-scanners"]'),
  ('attr-resolution',   '["cat-projection"]')
)
UPDATE attributes a SET updated_at = now(),
  categories = a.categories || (SELECT jsonb_agg(v) FROM jsonb_array_elements(filtres.liste) v WHERE NOT a.categories @> v)
FROM filtres WHERE a.id = filtres.id AND jsonb_array_length(a.categories) > 0 AND NOT a.categories @> filtres.liste;

UPDATE categories c SET product_count = (SELECT count(*) FROM products p WHERE p.category_id = c.id AND p.status = 'active');

COMMIT;

-- Résultat : produits par catégorie.
SELECT c.name AS categorie, count(p.id) AS produits FROM categories c JOIN products p ON p.category_id = c.id GROUP BY c.name ORDER BY 2 DESC;
