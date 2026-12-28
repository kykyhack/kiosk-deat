import griyoImg from '../assets/menu/griyo.jpg';
import tassoImg from '../assets/menu/tasso.jpg';
import poulImg from '../assets/menu/poul.jpg';
import djondjonImg from '../assets/menu/djondjon.jpg';
import pwasonImg from '../assets/menu/pwason.jpg';
import legimImg from '../assets/menu/legim.jpg';

// Done egzanp pou teste kiosk la san backend.
// Lè konektè D-eat la pare, done sa yo ap soti nan meni restoran an (menm meni ak app D-eat la).
// Foto egzanp yo soti nan modèl design lan.
// Chak plat gen `visibleKiosk` ak `visibleApp`: kiosk la montre sèlman plat ki gen visibleKiosk = true.

export const sampleRestaurant = {
  id: 'resto-demo',
  name: '[Non Restoran]',
  area: '[Adrès oswa zòn]',
  logoUrl: null,
  coverUrl: null,
  kioskId: 'kiosk-1',
  kioskLabel: 'Kiosk #1',
  tables: { prefix: 'D-', min: 1, max: 50 },
};

export const sampleCategories = [
  { id: 'main', name: 'Plat prensipal' },
  { id: 'sides', name: 'Akonpayman' },
  { id: 'sauces', name: 'Sòs ak pikliz' },
  { id: 'drinks', name: 'Bwason' },
  { id: 'desserts', name: 'Desè' },
];

const sideChoices = {
  id: 'side',
  label: 'Akonpayman',
  required: true,
  choices: [
    { id: 'bannann', label: 'Bannann peze', priceDelta: 0 },
    { id: 'diri-pwa', label: 'Diri ak pwa', priceDelta: 100 },
    { id: 'frit', label: 'Frit lamveritab', priceDelta: 150 },
  ],
};

const iceChoices = {
  id: 'ice',
  label: 'Glas',
  required: true,
  choices: [
    { id: 'glase', label: 'Glase', priceDelta: 0 },
    { id: 'san-glas', label: 'San glas', priceDelta: 0 },
  ],
};

export const sampleItems = [
  { id: 'griyo', categoryId: 'main', name: 'Griyo ak bannann peze', description: 'Vyann kochon marinen epi fri, sèvi ak bannann peze, pikliz ak sòs ti malis.', price: 850, imageUrl: griyoImg, visibleKiosk: true, visibleApp: true, available: true, options: [sideChoices] },
  { id: 'tasso', categoryId: 'main', name: 'Tasso kabrit', description: 'Kabrit fri, diri blan, sòs ti malis.', price: 950, imageUrl: tassoImg, visibleKiosk: true, visibleApp: true, available: true, options: [sideChoices] },
  { id: 'poul', categoryId: 'main', name: 'Poul nan sòs', description: 'Poul kreyòl, diri kole, salad.', price: 700, imageUrl: poulImg, visibleKiosk: true, visibleApp: true, available: true, options: [sideChoices] },
  { id: 'djondjon', categoryId: 'main', name: 'Diri djon djon', description: 'Ak pwa frans ak kribich.', price: 650, imageUrl: djondjonImg, visibleKiosk: true, visibleApp: true, available: true, options: [] },
  { id: 'pwason', categoryId: 'main', name: 'Pwason gwo sèl', description: 'Pwason antye, bannann fri.', price: 1100, imageUrl: pwasonImg, visibleKiosk: true, visibleApp: true, available: true, options: [sideChoices] },
  { id: 'legim', categoryId: 'main', name: 'Legim ak diri blan', description: 'Legim kreyòl ak vyann bèf.', price: 600, imageUrl: legimImg, visibleKiosk: true, visibleApp: true, available: true, options: [] },
  { id: 'bannann', categoryId: 'sides', name: 'Bannann peze', description: 'Pòsyon bannann peze.', price: 200, imageUrl: null, visibleKiosk: true, visibleApp: true, available: true, options: [] },
  { id: 'diri-pwa', categoryId: 'sides', name: 'Diri ak pwa', description: 'Pòsyon diri kole.', price: 250, imageUrl: null, visibleKiosk: true, visibleApp: true, available: true, options: [] },
  { id: 'pikliz', categoryId: 'sauces', name: 'Pikliz siplemantè', description: 'Ti bòl pikliz.', price: 75, imageUrl: null, visibleKiosk: true, visibleApp: true, available: true, options: [] },
  { id: 'ti-malis', categoryId: 'sauces', name: 'Sòs ti malis', description: 'Ti bòl sòs.', price: 50, imageUrl: null, visibleKiosk: true, visibleApp: true, available: true, options: [] },
  { id: 'grenadya', categoryId: 'drinks', name: 'Ji grenadya', description: 'Ji natirèl.', price: 300, imageUrl: null, visibleKiosk: true, visibleApp: false, available: true, options: [iceChoices] },
  { id: 'kowosol', categoryId: 'drinks', name: 'Ji kowosòl', description: 'Ji natirèl.', price: 300, imageUrl: null, visibleKiosk: true, visibleApp: true, available: false, options: [iceChoices] },
  { id: 'dlo', categoryId: 'drinks', name: 'Dlo', description: 'Boutèy dlo.', price: 100, imageUrl: null, visibleKiosk: true, visibleApp: true, available: true, options: [] },
  { id: 'labouyi', categoryId: 'desserts', name: 'Labouyi bannann', description: 'Labouyi cho.', price: 250, imageUrl: null, visibleKiosk: true, visibleApp: true, available: true, options: [] },
  { id: 'livrezon-only', categoryId: 'main', name: 'Plat espesyal livrezon', description: 'Egzanp yon plat ki kache sou kiosk la.', price: 900, imageUrl: null, visibleKiosk: false, visibleApp: true, available: true, options: [] },
];
