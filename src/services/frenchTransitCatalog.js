const st = (id, name, latitude, longitude) => ({ id, name, latitude, longitude });

export const FRENCH_CITIES = [
  { key: 'ALL', label: 'Toute la France' },
  { key: 'Paris / IDF', label: 'Paris / IDF' },
  { key: 'Lyon', label: 'Lyon (TCL)' },
  { key: 'Marseille', label: 'Marseille (RTM)' },
  { key: 'Lille', label: 'Lille (Ilévia)' },
  { key: 'Toulouse', label: 'Toulouse (Tisséo)' },
  { key: 'Bordeaux', label: 'Bordeaux (TBM)' },
  { key: 'Nantes', label: 'Nantes (Naolib)' },
  { key: 'Rennes', label: 'Rennes (STAR)' },
  { key: 'Strasbourg', label: 'Strasbourg (CTS)' },
  { key: 'Montpellier', label: 'Montpellier (TaM)' },
  { key: 'Nice', label: 'Nice (Lignes d’Azur)' },
];

export const DEFAULT_SNCF_STATIONS = [
  { id: 'sncf-ply', name: 'Paris Gare de Lyon', city: 'Paris', latitude: 48.8448, longitude: 2.3735 },
  { id: 'sncf-pmp', name: 'Paris Montparnasse', city: 'Paris', latitude: 48.8412, longitude: 2.3205 },
  { id: 'sncf-pno', name: 'Paris Gare du Nord', city: 'Paris', latitude: 48.8809, longitude: 2.3553 },
  { id: 'sncf-psl', name: 'Paris Saint-Lazare', city: 'Paris', latitude: 48.8763, longitude: 2.3254 },
  { id: 'sncf-pes', name: 'Paris Gare de l’Est', city: 'Paris', latitude: 48.8768, longitude: 2.3593 },
  { id: 'sncf-lpd', name: 'Lyon Part-Dieu', city: 'Lyon', latitude: 45.7606, longitude: 4.8594 },
  { id: 'sncf-lpe', name: 'Lyon Perrache', city: 'Lyon', latitude: 45.7485, longitude: 4.8257 },
  { id: 'sncf-msc', name: 'Marseille Saint-Charles', city: 'Marseille', latitude: 43.3027, longitude: 5.3804 },
  { id: 'sncf-bsj', name: 'Bordeaux Saint-Jean', city: 'Bordeaux', latitude: 44.8258, longitude: -0.5561 },
  { id: 'sncf-lfl', name: 'Lille Flandres', city: 'Lille', latitude: 50.6365, longitude: 3.0699 },
  { id: 'sncf-leu', name: 'Lille Europe', city: 'Lille', latitude: 50.6394, longitude: 3.0751 },
  { id: 'sncf-tma', name: 'Toulouse Matabiau', city: 'Toulouse', latitude: 43.6112, longitude: 1.4536 },
  { id: 'sncf-nan', name: 'Gare de Nantes', city: 'Nantes', latitude: 47.2173, longitude: -1.5419 },
  { id: 'sncf-ren', name: 'Gare de Rennes', city: 'Rennes', latitude: 48.1033, longitude: -1.6724 },
  { id: 'sncf-str', name: 'Gare de Strasbourg', city: 'Strasbourg', latitude: 48.5850, longitude: 7.7345 },
  { id: 'sncf-nic', name: 'Nice-Ville', city: 'Nice', latitude: 43.7045, longitude: 7.2619 },
  { id: 'sncf-mtp', name: 'Montpellier Saint-Roch', city: 'Montpellier', latitude: 43.6047, longitude: 3.8807 },
  { id: 'sncf-avt', name: 'Avignon TGV', city: 'Avignon', latitude: 43.9216, longitude: 4.7858 },
  { id: 'sncf-aix', name: 'Aix-en-Provence TGV', city: 'Aix-en-Provence', latitude: 43.4552, longitude: 5.3175 },
  { id: 'sncf-gre', name: 'Gare de Grenoble', city: 'Grenoble', latitude: 45.1915, longitude: 5.7145 },
];

export const NATIONAL_URBAN_LINES = [
  {
    id: 'IDFM:C01742', code: 'A', name: 'RER A', city: 'Paris / IDF', mode: 'RER', color: '#E3051C',
    stations: [
      st('rera-1', 'La Défense', 48.8918, 2.2379), st('rera-2', 'Charles de Gaulle - Étoile', 48.8739, 2.2951),
      st('rera-3', 'Auber', 48.8724, 2.3289), st('rera-4', 'Châtelet - Les Halles', 48.8617, 2.3470),
      st('rera-5', 'Gare de Lyon', 48.8448, 2.3735), st('rera-6', 'Nation', 48.8484, 2.3959),
      st('rera-7', 'Vincennes', 48.8473, 2.4337),
    ],
  },
  {
    id: 'IDFM:C01743', code: 'B', name: 'RER B', city: 'Paris / IDF', mode: 'RER', color: '#5291CE',
    stations: [
      st('rerb-1', 'Gare du Nord', 48.8809, 2.3553), st('rerb-2', 'Châtelet - Les Halles', 48.8617, 2.3470),
      st('rerb-3', 'Saint-Michel Notre-Dame', 48.8535, 2.3441), st('rerb-4', 'Luxembourg', 48.8455, 2.3398),
      st('rerb-5', 'Denfert-Rochereau', 48.8339, 2.3324), st('rerb-6', 'Cité Universitaire', 48.8215, 2.3388),
    ],
  },
  {
    id: 'IDFM:C01371', code: '1', name: 'Métro 1', city: 'Paris / IDF', mode: 'Metro', color: '#FFCD00',
    stations: [
      st('m1-1', 'La Défense', 48.8918, 2.2379), st('m1-2', 'Porte Maillot', 48.8781, 2.2824),
      st('m1-3', 'Charles de Gaulle - Étoile', 48.8739, 2.2951), st('m1-4', 'Concorde', 48.8656, 2.3212),
      st('m1-5', 'Palais Royal - Musée du Louvre', 48.8626, 2.3359), st('m1-6', 'Châtelet', 48.8584, 2.3474),
      st('m1-7', 'Bastille', 48.8531, 2.3691), st('m1-8', 'Gare de Lyon', 48.8448, 2.3735),
      st('m1-9', 'Nation', 48.8484, 2.3959),
    ],
  },
  {
    id: 'IDFM:C01384', code: '14', name: 'Métro 14', city: 'Paris / IDF', mode: 'Metro', color: '#662483',
    stations: [
      st('m14-1', 'Saint-Ouen', 48.9048, 2.3144), st('m14-2', 'Saint-Lazare', 48.8756, 2.3257),
      st('m14-3', 'Pyramides', 48.8649, 2.3336), st('m14-4', 'Châtelet', 48.8584, 2.3474),
      st('m14-5', 'Gare de Lyon', 48.8448, 2.3735), st('m14-6', 'Bibliothèque François Mitterrand', 48.8298, 2.3758),
    ],
  },
  {
    id: 'IDFM:C01740', code: 'L', name: 'Transilien L', city: 'Paris / IDF', mode: 'Train', color: '#CEADD2',
    stations: [
      st('tl-1', 'Gare Saint-Lazare', 48.8763, 2.3254), st('tl-2', 'Pont Cardinet', 48.8878, 2.3141),
      st('tl-3', 'Clichy - Levallois', 48.8975, 2.2974), st('tl-4', 'Asnières-sur-Seine', 48.9056, 2.2831),
      st('tl-5', 'Bécon les Bruyères', 48.9054, 2.2687), st('tl-6', 'Les Vallées', 48.9114, 2.2564),
      st('tl-7', 'La Garenne-Colombes', 48.9096, 2.2398), st('tl-8', 'Nanterre Université', 48.9014, 2.2148),
    ],
  },
  {
    id: 'LYON:MA', code: 'A', name: 'Métro A (Lyon)', city: 'Lyon', mode: 'Metro', color: '#E3051C',
    stations: [
      st('lma-1', 'Perrache', 45.7485, 4.8257), st('lma-2', 'Bellecour', 45.7577, 4.8336),
      st('lma-3', 'Cordeliers', 45.7634, 4.8359), st('lma-4', 'Hôtel de Ville - Louis Pradel', 45.7674, 4.8364),
      st('lma-5', 'Masséna', 45.7694, 4.8531), st('lma-6', 'Charpennes - Charles Hernu', 45.7705, 4.8633),
      st('lma-7', 'Laurent Bonnevay', 45.7651, 4.8998), st('lma-8', 'Vaulx-en-Velin La Soie', 45.7611, 4.9219),
    ],
  },
  {
    id: 'LYON:MB', code: 'B', name: 'Métro B (Lyon)', city: 'Lyon', mode: 'Metro', color: '#0072BC',
    stations: [
      st('lmb-1', 'Charpennes - Charles Hernu', 45.7705, 4.8633), st('lmb-2', 'Brotteaux', 45.7669, 4.8594),
      st('lmb-3', 'Gare Part-Dieu - Vivier Merle', 45.7606, 4.8576), st('lmb-4', 'Saxe - Gambetta', 45.7538, 4.8468),
      st('lmb-5', 'Jean Macé', 45.7455, 4.8424), st('lmb-6', 'Debourg', 45.7314, 4.8344),
      st('lmb-7', 'Gare d’Oullins', 45.7168, 4.8142),
    ],
  },
  {
    id: 'LYON:MD', code: 'D', name: 'Métro D (Lyon)', city: 'Lyon', mode: 'Metro', color: '#009E49',
    stations: [
      st('lmd-1', 'Gare de Vaise', 45.7801, 4.8051), st('lmd-2', 'Vieux Lyon - Cathédrale St-Jean', 45.7600, 4.8258),
      st('lmd-3', 'Bellecour', 45.7577, 4.8336), st('lmd-4', 'Guillotière - Gabriel Péri', 45.7554, 4.8421),
      st('lmd-5', 'Saxe - Gambetta', 45.7538, 4.8468), st('lmd-6', 'Grange Blanche', 45.7429, 4.8789),
      st('lmd-7', 'Gare de Vénissieux', 45.7051, 4.8881),
    ],
  },
  {
    id: 'MRS:M1', code: 'M1', name: 'Métro 1 (Marseille)', city: 'Marseille', mode: 'Metro', color: '#0088CE',
    stations: [
      st('mm1-1', 'La Rose', 43.3361, 5.4314), st('mm1-2', 'Saint-Charles', 43.3027, 5.3802),
      st('mm1-3', 'Vieux-Port - Hôtel de Ville', 43.2957, 5.3746), st('mm1-4', 'Estrangin - Préfecture', 43.2906, 5.3788),
      st('mm1-5', 'Castellane', 43.2858, 5.3840), st('mm1-6', 'La Timone', 43.2903, 5.4018),
      st('mm1-7', 'La Fourragère', 43.3023, 5.4317),
    ],
  },
  {
    id: 'MRS:M2', code: 'M2', name: 'Métro 2 (Marseille)', city: 'Marseille', mode: 'Metro', color: '#E3051C',
    stations: [
      st('mm2-1', 'Gèze', 43.3292, 5.3688), st('mm2-2', 'Joliette', 43.3052, 5.3669),
      st('mm2-3', 'Saint-Charles', 43.3027, 5.3802), st('mm2-4', 'Noailles', 43.2969, 5.3816),
      st('mm2-5', 'Castellane', 43.2858, 5.3840), st('mm2-6', 'Rond-Point du Prado', 43.2721, 5.3895),
      st('mm2-7', 'Sainte-Marguerite Dromel', 43.2704, 5.4024),
    ],
  },
  {
    id: 'LIL:M1', code: 'M1', name: 'Métro 1 (Lille)', city: 'Lille', mode: 'Metro', color: '#FFCC00',
    stations: [
      st('lm1-1', 'CHU - Eurasanté', 50.6081, 3.0338), st('lm1-2', 'Porte des Postes', 50.6184, 3.0497),
      st('lm1-3', 'République - Beaux-Arts', 50.6315, 3.0609), st('lm1-4', 'Gare Lille Flandres', 50.6365, 3.0699),
      st('lm1-5', 'Pont de Bois', 50.6257, 3.1332), st('lm1-6', 'Quatre Cantons - Stade Pierre-Mauroy', 50.6054, 3.1398),
    ],
  },
  {
    id: 'TLS:MA', code: 'A', name: 'Métro A (Toulouse)', city: 'Toulouse', mode: 'Metro', color: '#E3051C',
    stations: [
      st('tma-1', 'Basso Cambo', 43.5701, 1.3924), st('tma-2', 'Arènes', 43.5930, 1.4184),
      st('tma-3', 'Saint-Cyprien - République', 43.5978, 1.4316), st('tma-4', 'Capitole', 43.6044, 1.4454),
      st('tma-5', 'Jean-Jaurès', 43.6058, 1.4489), st('tma-6', 'Marengo - SNCF', 43.6112, 1.4536),
      st('tma-7', 'Balma - Gramont', 43.6295, 1.4832),
    ],
  },
  {
    id: 'BDX:TB', code: 'B', name: 'Tram B (Bordeaux)', city: 'Bordeaux', mode: 'Tram', color: '#E3004F',
    stations: [
      st('btb-1', 'Berges de la Garonne', 44.8761, -0.5419), st('btb-2', 'Cité du Vin', 44.8622, -0.5523),
      st('btb-3', 'Quinconces', 44.8445, -0.5735), st('btb-4', 'Hôtel de Ville', 44.8378, -0.5778),
      st('btb-5', 'Victoire', 44.8309, -0.5729), st('btb-6', 'Peixotto', 44.8066, -0.5916),
      st('btb-7', 'Pessac Centre', 44.8051, -0.6317),
    ],
  },
  {
    id: 'NTE:T1', code: 'T1', name: 'Tram 1 (Nantes)', city: 'Nantes', mode: 'Tram', color: '#009E49',
    stations: [
      st('nt1-1', 'François Mitterrand', 47.2225, -1.6378), st('nt1-2', 'Commerce', 47.2137, -1.5567),
      st('nt1-3', 'Gare Nord', 47.2177, -1.5422), st('nt1-4', 'Haluchère - Batignolles', 47.2489, -1.5223),
      st('nt1-5', 'Beaujoire', 47.2584, -1.5256),
    ],
  },
  {
    id: 'RNS:MA', code: 'a', name: 'Métro a (Rennes)', city: 'Rennes', mode: 'Metro', color: '#E3051C',
    stations: [
      st('rma-1', 'J.F. Kennedy', 48.1213, -1.7112), st('rma-2', 'Sainte-Anne', 48.1145, -1.6805),
      st('rma-3', 'République', 48.1098, -1.6791), st('rma-4', 'Gares', 48.1036, -1.6723),
      st('rma-5', 'La Poterie', 48.0872, -1.6445),
    ],
  },
  {
    id: 'SXB:TA', code: 'A', name: 'Tram A (Strasbourg)', city: 'Strasbourg', mode: 'Tram', color: '#E3051C',
    stations: [
      st('sta-1', 'Parc des Sports', 48.5975, 7.7024), st('sta-2', 'Gare Centrale', 48.5850, 7.7345),
      st('sta-3', 'Homme de Fer', 48.5841, 7.7449), st('sta-4', 'Étoile Bourse', 48.5745, 7.7533),
      st('sta-5', 'Illkirch Graffenstaden', 48.5236, 7.7126),
    ],
  },
  {
    id: 'MPL:T1', code: 'T1', name: 'Tram 1 (Montpellier)', city: 'Montpellier', mode: 'Tram', color: '#0055A4',
    stations: [
      st('mt1-1', 'Mosson', 43.6164, 3.8195), st('mt1-2', 'Comédie', 43.6085, 3.8796),
      st('mt1-3', 'Gare Saint-Roch', 43.6047, 3.8807), st('mt1-4', 'Place de l’Europe', 43.6075, 3.8962),
      st('mt1-5', 'Odysseum', 43.6038, 3.9203),
    ],
  },
  {
    id: 'NCE:T1', code: 'L1', name: 'Tram L1 (Nice)', city: 'Nice', mode: 'Tram', color: '#E3051C',
    stations: [
      st('nct1-1', 'Henri Sappia', 43.7289, 7.2543), st('nct1-2', 'Gare Thiers', 43.7045, 7.2619),
      st('nct1-3', 'Jean Médecin', 43.7011, 7.2662), st('nct1-4', 'Masséna', 43.6974, 7.2701),
      st('nct1-5', 'Hôpital Pasteur', 43.7192, 7.2901),
    ],
  },
];
