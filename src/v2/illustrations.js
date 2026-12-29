// Ilistrasyon 3D pou chak plat (Microsoft Fluent Emoji, lisans MIT).
// Lè meni D-eat la konekte, foto oswa ilistrasyon an ap soti nan done plat la.
const files = import.meta.glob('../assets/illus/*.webp', { eager: true, import: 'default' });

const byId = {};
Object.entries(files).forEach(([path, url]) => {
  const id = path.split('/').pop().replace('.webp', '');
  byId[id] = url;
});

export function illustrationFor(item) {
  return byId[item.id] || item.imageUrl || null;
}

// Ti deskripsyon kout pou kat yo (konpozisyon plat la).
export const shortDesc = {
  griyo: 'Griyo, bannann peze, pikliz',
  tasso: 'Kabrit fri, diri blan, sòs',
  poul: 'Poul kreyòl, diri kole, salad',
  djondjon: 'Diri djon djon, pwa frans',
  pwason: 'Pwason antye, bannann fri',
  legim: 'Legim, diri blan, vyann bèf',
  bannann: 'Pòsyon bannann peze',
  'diri-pwa': 'Diri kole ak pwa wouj',
  pikliz: 'Pikliz pike lakay',
  'ti-malis': 'Sòs ti malis fre',
  grenadya: 'Grenadya fre, glas',
  kowosol: 'Kowosòl, lèt, sik',
  dlo: 'Dlo trete 500 ml',
  labouyi: 'Bannann, lèt, kannèl',
};
