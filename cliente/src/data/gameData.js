export const STORAGE_KEY = 'doublelevel_prototype_v1';

export function generateSecureChildCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const block = (len) => {
    let out = '';
    for (let i = 0; i < len; i++) {
      const idx = Math.floor(Math.random() * chars.length);
      out += chars[idx];
    }
    return out;
  };
  return `DL-${block(4)}-${block(4)}-${block(4)}`;
}

export const TIME_PALETTES = {
  morning: {
    label: 'MAÑANA',
    dot: '#ffe082',
    sky: ['#7cc6fe', '#a9def9', '#d8f3dc', '#fff3b0'],
    orbColor: '#fff0a6',
    orbX: 0.22,
    orbY: 0.22,
    isMoon: false,
    starAlpha: 0,
    cloudLight: '#ffffff',
    cloudShade: '#d4ebf7',
    hillFar: '#8ec5ed',
    hillNear: '#6fc298',
    grass: '#4cb382',
    houseWall: '#fffdf7',
    houseRoof: '#de785c',
    litWindow: false
  },
  afternoon: {
    label: 'TARDE',
    dot: '#64b5f6',
    sky: ['#4ea8de', '#72efdd', '#b8f2e6', '#edf6f9'],
    orbColor: '#ffe66d',
    orbX: 0.75,
    orbY: 0.17,
    isMoon: false,
    starAlpha: 0,
    cloudLight: '#ffffff',
    cloudShade: '#cbe2f0',
    hillFar: '#7cb2e6',
    hillNear: '#5eb28e',
    grass: '#3d8f69',
    houseWall: '#fffaf0',
    houseRoof: '#c76758',
    litWindow: false
  },
  sunset: {
    label: 'ATARDECER',
    dot: '#ff7b54',
    sky: ['#352972', '#7d448b', '#cf576a', '#f7884b', '#ffd166'],
    orbColor: '#ffc15e',
    orbX: 0.78,
    orbY: 0.39,
    isMoon: false,
    starAlpha: 0.25,
    cloudLight: '#ffd8be',
    cloudShade: '#9b5588',
    hillFar: '#5a4887',
    hillNear: '#a65b7d',
    grass: '#4c6d75',
    houseWall: '#ffe4c9',
    houseRoof: '#9c3e52',
    litWindow: true
  },
  night: {
    label: 'NOCHE',
    dot: '#a29bfe',
    sky: ['#0f1326', '#18203d', '#232c54', '#2f3969'],
    orbColor: '#fff8d6',
    orbX: 0.22,
    orbY: 0.19,
    isMoon: true,
    starAlpha: 0.92,
    cloudLight: '#525b8a',
    cloudShade: '#333a5e',
    hillFar: '#262e52',
    hillNear: '#204050',
    grass: '#1c3842',
    houseWall: '#c6c0d9',
    houseRoof: '#6c4557',
    litWindow: true
  }
};

export function getTimeSlotFromHour(hour) {
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 20) return 'sunset';
  return 'night';
}

export const DIFFICULTY_REWARDS = {
  facil: { label: 'Fácil', xp: 10, gold: 5, dmg: 12, badgeClass: 'diff-facil' },
  media: { label: 'Media', xp: 20, gold: 10, dmg: 22, badgeClass: 'diff-media' },
  dificil: { label: 'Difícil', xp: 35, gold: 18, dmg: 36, badgeClass: 'diff-dificil' },
  epica: { label: 'Épica', xp: 55, gold: 30, dmg: 55, badgeClass: 'diff-epica' }
};

export const TASK_CATEGORIES = {
  autocuidado: { id: 'autocuidado', icon: '🌸', label: 'Autocuidado y Bienestar' },
  escuela: { id: 'escuela', icon: '📚', label: 'Escuela y Universidad' },
  trabajo: { id: 'trabajo', icon: '💼', label: 'Trabajo y Emprendimiento' },
  fisico: { id: 'fisico', icon: '💪', label: 'Físico y Salud' },
  hogar: { id: 'hogar', icon: '🏠', label: 'Hogar y Rutina Diaria' },
  otra: { id: 'otra', icon: '✨', label: 'Otra' }
};

export const WEEKLY_BOSSES = [
  {
    id: 'nube_procrastinacion',
    name: 'La Nube de la Procrastinación',
    hint: 'Nubecita esponjosa cansada · vence con estudio o trabajo',
    maxHp: 120
  },
  {
    id: 'monstruo_cobijas',
    name: 'El Monstruo de las Cobijas',
    hint: 'Fantasmita en cobija · vence con físico o rutina',
    maxHp: 120
  },
  {
    id: 'montana_pendientes',
    name: 'La Montaña de Pendientes',
    hint: 'Papeles con ojitos · vence completando misiones',
    maxHp: 120
  }
];

export const SHOP_CATALOG = [
  { id: 'cat_hat', tab: 'character', slot: 'head', name: 'Sombrerito de Gato', price: 25, icon: '🐱' },
  { id: 'pastel_armor', tab: 'character', slot: 'body', name: 'Armadura Pastel Cozy', price: 40, icon: '🧥' },
  { id: 'star_wand', tab: 'character', slot: 'weapon', name: 'Varita Estrellada', price: 35, icon: '🪄' },
  { id: 'cozy_scarf_item', tab: 'character', slot: 'acc', name: 'Bufanda Cozy', price: 20, icon: '🧣' },
  { id: 'pet_bed', tab: 'cabin', decorKey: 'pet_bed', name: 'Camita de Mascota', price: 30, icon: '🛏️' },
  { id: 'cozy_rug', tab: 'cabin', decorKey: 'cozy_rug', name: 'Alfombra Tejida', price: 25, icon: '🧶' },
  { id: 'potted_plant', tab: 'cabin', decorKey: 'potted_plant', name: 'Plantita de Ventana', price: 20, icon: '🪴' },
  { id: 'wall_frame', tab: 'cabin', decorKey: 'wall_frame', name: 'Cuadrito del Bosque', price: 35, icon: '🖼️' }
];

export const BOY_HAIRSTYLES = [
  { id: 'boy_classic', label: 'Corto Clásico' },
  { id: 'boy_soft', label: 'Melenita Suave' },
  { id: 'boy_fringed', label: 'Deportivo con Flequillo' },
  { id: 'boy_curly', label: 'Rizado Cozy' }
];

export const GIRL_HAIRSTYLES = [
  { id: 'girl_twintails', label: 'Trenzas Dobles' },
  { id: 'girl_highponytail', label: 'Coleta Alta' },
  { id: 'girl_halfup', label: 'Media Cola con Lazo' },
  { id: 'girl_wavy', label: 'Melena Ondulada' }
];

export const DEFAULT_STATE = {
  view: 'register',
  regStep: 1,
  email: '',
  password: '',
  emailVerified: false,
  pendingCode: '',
  foundFrom: '',
  purpose: '',
  hasCharacter: false,
  familyLinkCode: generateSecureChildCode(),
  children: [],
  activeChildId: null,
  childHasCharacter: false,
  activeRole: null,
  xp: 0,
  level: 1,
  gold: 30,
  hp: 100,
  maxHp: 100,
  showToasts: true,
  bossIndex: 0,
  bossHp: 120,
  ownedItems: ['potted_plant'],
  equipped: { head: null, body: null, weapon: null, acc: null },
  cabinDecor: ['potted_plant'],
  takenNames: ['Lia', 'Kael', 'Milo'],
  character: {
    name: '',
    gender: 'boy',
    hairStyle: 'boy_classic',
    skin: '#ffe5cc',
    hairColor: '#6e4730',
    hairLabel: 'Castaño',
    eyeColor: '#5c3a21',
    eyeLabel: 'Café',
    accessory: 'none'
  },
  tasks: [
    { id: 1, title: 'Estudiar o avanzar metas', category: 'escuela', difficulty: 'media', xp: 20, gold: 10, done: false },
    { id: 2, title: 'Tomar agua y estirarse', category: 'autocuidado', difficulty: 'facil', xp: 10, gold: 5, done: false },
    { id: 3, title: 'Ordenar escritorio y cuarto', category: 'hogar', difficulty: 'media', xp: 20, gold: 10, done: false }
  ]
};