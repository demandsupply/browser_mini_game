export interface EventBus<E> {
  emit(event: E): void;
  /** Subscribes; returns the unsubscribe function. */
  on(handler: (event: E) => void): () => void;
  clear(): void;
}

/** Small typed synchronous event bus. */
export function createEventBus<E>(): EventBus<E> {
  const handlers = new Set<(event: E) => void>();
  return {
    emit(event) {
      for (const h of [...handlers]) h(event);
    },
    on(handler) {
      handlers.add(handler);
      return () => {
        handlers.delete(handler);
      };
    },
    clear() {
      handlers.clear();
    },
  };
}
