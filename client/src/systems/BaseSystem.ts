/** Contract for non-rendering game systems managed by a scene or game layer. */
export abstract class BaseSystem {
  abstract init(): void;

  abstract update(delta: number): void;

  abstract destroy(): void;
}
