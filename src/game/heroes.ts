export interface Hero {
  id: string;
  name: string;
  title: string;
  headColor: string;
  helmetColor: string;
  bodyColor: string;
  perk: 'bombs' | 'flame' | 'speed' | 'heart';
}

export const HEROES: Hero[] = [
  { id: 'blaze', name: 'Blaze', title: 'Trailblazer', headColor: '#FFE0B2', helmetColor: '#F59E0B', bodyColor: '#2D6DB5', perk: 'flame' },
  { id: 'sunny', name: 'Sunny', title: 'Morning Star', headColor: '#FFDCA8', helmetColor: '#FBBF24', bodyColor: '#E67E22', perk: 'speed' },
  { id: 'leaf', name: 'Leaf', title: 'Grove Keeper', headColor: '#FFE7C4', helmetColor: '#4ADE80', bodyColor: '#16A34A', perk: 'heart' },
  { id: 'brook', name: 'Brook', title: 'River Runner', headColor: '#FFE0B2', helmetColor: '#38BDF8', bodyColor: '#0369A1', perk: 'speed' },
  { id: 'terra', name: 'Terra', title: 'Stone Heart', headColor: '#F5CBA7', helmetColor: '#A16207', bodyColor: '#92400E', perk: 'heart' },
  { id: 'coral', name: 'Coral', title: 'Cove Diver', headColor: '#FFD9B2', helmetColor: '#F472B6', bodyColor: '#BE185D', perk: 'bombs' },
  { id: 'gale', name: 'Gale', title: 'Wind Spirit', headColor: '#FFE4C8', helmetColor: '#E2E8F0', bodyColor: '#475569', perk: 'speed' },
  { id: 'ember', name: 'Ember', title: 'Ruins Raider', headColor: '#F8C471', helmetColor: '#EF4444', bodyColor: '#B91C1C', perk: 'flame' },
  { id: 'sage', name: 'Sage', title: 'Old Wisdom', headColor: '#FFE9CC', helmetColor: '#84CC16', bodyColor: '#3F6212', perk: 'flame' },
  { id: 'pebble', name: 'Pebble', title: 'Little Bricks', headColor: '#FFE0B2', helmetColor: '#94A3B8', bodyColor: '#334155', perk: 'heart' },
  { id: 'marina', name: 'Marina', title: 'Tide Caller', headColor: '#FFDFC0', helmetColor: '#2DD4BF', bodyColor: '#0F766E', perk: 'bombs' },
  { id: 'cliff', name: 'Cliff', title: 'Highland Guard', headColor: '#F5CBA7', helmetColor: '#6366F1', bodyColor: '#3730A3', perk: 'bombs' },
  { id: 'glimmer', name: 'Glimmer', title: 'Cavern Scout', headColor: '#FFE8CC', helmetColor: '#FCD34D', bodyColor: '#A16207', perk: 'flame' },
  { id: 'ronnie', name: 'Ronnie', title: 'Crate Crusher', headColor: '#FFDAB2', helmetColor: '#F97316', bodyColor: '#7C2D12', perk: 'bombs' },
  { id: 'pip', name: 'Pip', title: 'Tiny Tornado', headColor: '#FFE4C8', helmetColor: '#FDE68A', bodyColor: '#0E7490', perk: 'speed' },
];

export function heroById(id: string): Hero {
  return HEROES.find((h) => h.id === id) ?? HEROES[0];
}

export const PERK_LABEL: Record<Hero['perk'], string> = {
  bombs: 'Starts with an extra bomb',
  flame: 'Starts with a bigger blast',
  speed: 'Starts faster',
  heart: 'Starts with an extra heart',
};
