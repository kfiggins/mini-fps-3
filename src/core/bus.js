// Synchronous event bus — the only way slices talk to each other.
export function createBus() {
  const map = new Map();
  return {
    on(name, fn) {
      if (!map.has(name)) map.set(name, []);
      map.get(name).push(fn);
    },
    emit(name, payload) {
      const l = map.get(name);
      if (!l) return;
      for (let i = 0; i < l.length; i++) l[i](payload === undefined ? {} : payload);
    },
  };
}
