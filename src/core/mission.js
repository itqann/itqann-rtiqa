/** Serializable content and gameplay rules, independent of the graphics engine. */
export const WORLD_LIMIT = 19;
export const START = Object.freeze({ x: 0, z: 12 });
export const ITEMS = Object.freeze([
  Object.freeze({ id: "notebook", x: -7, z: 6, color: 0x55cdbb }),
  Object.freeze({ id: "pencil", x: 7, z: 5, color: 0xffc857 }),
  Object.freeze({ id: "battery", x: -7, z: -5, color: 0xc7a8ff }),
  Object.freeze({ id: "wire", x: 7, z: -7, color: 0xff9b78 }),
]);
export const STATION = Object.freeze({ x: 0, z: -12 });
export const COLLECT_RADIUS = 1.8;
export const STATION_RADIUS = 2.8;
export const SCHEMA_VERSION = 1;
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const createState = () => ({ version: SCHEMA_VERSION, position: { ...START }, inventory: [], complete: false });

export function canCollect(state, item) {
  return !state.complete && !state.inventory.includes(item.id) && distance(state.position, item) <= COLLECT_RADIUS;
}

export function collect(state, id) {
  const item = ITEMS.find(candidate => candidate.id === id);
  if (!item || !canCollect(state, item)) return state;
  return { ...state, inventory: [...state.inventory, id] };
}

export function canSolve(state) {
  return !state.complete && ITEMS.every(item => state.inventory.includes(item.id)) &&
    distance(state.position, STATION) <= STATION_RADIUS;
}

export function solve(state, answer) {
  return canSolve(state) && answer === "closed-circuit" ? { ...state, complete: true } : state;
}

export const points = state => state.inventory.length * 25 + (state.complete ? 100 : 0);

export function move(state, dx, dz, dt, speed = 6) {
  if (![dx, dz, dt, speed].every(Number.isFinite) || dt < 0 || speed < 0) return state;
  const length = Math.hypot(dx, dz);
  if (!length) return state;
  const step = Math.min(dt, 0.05) * Math.min(speed, 9) / Math.max(length, 1);
  const clamp = n => Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, n));
  return { ...state, position: { x: clamp(state.position.x + dx * step), z: clamp(state.position.z + dz * step) } };
}

export function restore(raw) {
  try {
    const state = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!state || state.version !== SCHEMA_VERSION || !state.position || !Array.isArray(state.inventory)) return createState();
    const { x, z } = state.position;
    if (![x, z].every(Number.isFinite) || Math.abs(x) > WORLD_LIMIT || Math.abs(z) > WORLD_LIMIT) return createState();
    if (!state.inventory.every(id => ITEMS.some(item => item.id === id))) return createState();
    const inventory = [...new Set(state.inventory)];
    return { version: SCHEMA_VERSION, position: { x, z }, inventory, complete: state.complete === true && inventory.length === ITEMS.length };
  } catch { return createState(); }
}
