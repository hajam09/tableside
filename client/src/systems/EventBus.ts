import { GameEvents } from '../constants/events';
import type { GameEventPayloads } from '../constants/events';

type EventListener<E extends GameEvents> = (payload: GameEventPayloads[E]) => void;

/** Provides typed subscriptions and emissions for game-wide events. */
class TypedEventBus {
  private readonly listeners = new Map<
    GameEvents,
    Set<{ listener: (payload: never) => void; context?: object; once: boolean }>
  >();

  on<E extends GameEvents>(event: E, listener: EventListener<E>, context?: object): this {
    this.addListener(event, listener, context, false);
    return this;
  }

  off<E extends GameEvents>(event: E, listener?: EventListener<E>, context?: object): this {
    if (!listener) {
      if (context) {
        const eventListeners = this.listeners.get(event);
        eventListeners?.forEach((entry) => {
          if (entry.context === context) {
            eventListeners.delete(entry);
          }
        });
      } else {
        this.listeners.delete(event);
      }
      return this;
    }

    const eventListeners = this.listeners.get(event);
    eventListeners?.forEach((entry) => {
      if (entry.listener === listener && (!context || entry.context === context)) {
        eventListeners.delete(entry);
      }
    });
    return this;
  }

  once<E extends GameEvents>(event: E, listener: EventListener<E>, context?: object): this {
    this.addListener(event, listener, context, true);
    return this;
  }

  emit<E extends GameEvents>(event: E, payload: GameEventPayloads[E]): boolean {
    const eventListeners = this.listeners.get(event);
    if (!eventListeners?.size) {
      return false;
    }

    for (const entry of [...eventListeners]) {
      if (entry.once) {
        eventListeners.delete(entry);
      }
      entry.listener.call(entry.context, payload as never);
    }
    return true;
  }

  emitSafely<E extends GameEvents>(event: E, payload: GameEventPayloads[E]): boolean {
    const eventListeners = this.listeners.get(event);
    if (!eventListeners?.size) return false;

    let loggedListenerError = false;
    for (const entry of [...eventListeners]) {
      if (entry.once) eventListeners.delete(entry);
      try {
        entry.listener.call(entry.context, payload as never);
      } catch (error) {
        if (!loggedListenerError) {
          console.error(`Listener failed while handling "${event}":`, error);
          loggedListenerError = true;
        }
      }
    }
    return true;
  }

  private addListener<E extends GameEvents>(
    event: E,
    listener: EventListener<E>,
    context: object | undefined,
    once: boolean,
  ): void {
    let eventListeners = this.listeners.get(event);
    if (!eventListeners) {
      eventListeners = new Set();
      this.listeners.set(event, eventListeners);
    }
    eventListeners.add({
      listener: listener as (payload: never) => void,
      context,
      once,
    });
  }
}

export const eventBus = new TypedEventBus();
