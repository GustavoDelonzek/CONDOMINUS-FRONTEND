// Tons 700: texto branco com contraste AA (4,5:1) em todos; os tons 500 de antes ficavam entre
// 2,1 e 4,4:1 (axe, FRONT #42).
const AVATAR_COLORS = ['#4338CA', '#B45309', '#047857', '#B91C1C', '#6D28D9', '#0369A1'];

export function initialsFor(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || '??'
  );
}

export function colorFor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}
