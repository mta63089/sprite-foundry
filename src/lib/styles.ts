export const STYLES = [
  {id:'classic', name:'Classic', caption:'Original tactical RPG', image:'/styles/classic.png', reference:'hero', color:'#e5e1d8', guidance:'Classic late-1990s tactical pixel art. Grounded proportions, cool steel, earthy shadows, economical clusters and rich material contrast.'},
  {id:'gilded', name:'Gilded', caption:'Ornate high fantasy', image:'/styles/gilded.png', reference:'ash-vandalier', color:'#eee2c8', guidance:'Ornate high-fantasy treatment within the same Vandal Hearts pixel language. Sculpted shapes, luminous accents and bold metal highlights; honor the requested costume and palette, not necessarily gold.'},
  {id:'nocturne', name:'Nocturne', caption:'Dark fantasy', image:'/styles/nocturne.png', reference:'dumas', color:'#dcdce8', guidance:'Dark-fantasy treatment within the same Vandal Hearts pixel language. Dramatic dark massing, restrained bright accents, strong silhouettes and deep cool shadows, while keeping the requested equipment and palette.'},
] as const;
export type StyleId=typeof STYLES[number]['id'];
export function getStyle(id?:StyleId){return STYLES.find(s=>s.id===id)??STYLES[0];}
