// Rejestr = lista "wtyczek". Dzięki niemu nowy typ pola, chunk, widok czy język
// dodaje się jednym wywołaniem register(), bez przerabiania reszty aplikacji.

export function createRegistry() {
  const items = new Map();
  return {
    register(item) {
      if (items.has(item.id)) throw new Error(`Duplicate id: ${item.id}`);
      items.set(item.id, item);
      return item;
    },
    get: (id) => items.get(id),
    all: () => [...items.values()]
  };
}
