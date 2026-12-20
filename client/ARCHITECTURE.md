# Architecture conventions

## Folders

- `config/`: Phaser game configuration.
- `scenes/`: thin Phaser scene lifecycle and wiring.
- `entities/`: rendered game objects such as containers and sprites.
- `systems/`: game logic and typed cross-module event communication; keep Phaser dependencies out unless required.
- `data/`: typed static game data such as recipes and items.
- `ui/`: rendered interface components.
- `constants/`: shared constant values and event definitions.
- `types/`: shared TypeScript types.
- `utils/`: small reusable, testable helpers.

## Principles and naming

Keep game logic/data separate from rendering. Scenes delegate work to systems; modules communicate through the typed event bus. Store static game data as typed constants, and use named constants/enums instead of magic values. Files and classes use PascalCase; utility and constants files use camelCase. Constant values use `UPPER_SNAKE_CASE`; enum names use PascalCase. Keep one class per file, declare explicit return types on public methods, and use `import type` for type-only dependencies.

## Adding modules

- **Scene:** create a PascalCase class extending `BaseScene`, use a key from `SCENE_KEYS`, and keep `onCreate()` focused on wiring. Register it in `config/gameConfig.ts` and add a key if needed.
- **System:** add a PascalCase class extending `BaseSystem`; implement `init`, `update`, and `destroy`. Keep it independent of Phaser where possible and have scenes coordinate its lifecycle.
- **Event:** add a PascalCase member to `GameEvents` and a matching payload type to `GameEventPayloads`. Publish and subscribe through the shared `eventBus`; never pass direct module references for cross-module communication.

## Adding an asset

Add a key to `ImageKeys`, `SpritesheetKeys`, or `AudioKeys` in `data/assetManifest.ts`, then add a matching typed entry to `ASSET_MANIFEST` with its path relative to `/assets`. Images need `type: 'image'`; spritesheets use `type: 'spritesheet'` and `frameConfig`; audio uses `type: 'audio'`. Store files under `public/assets/`; `AssetLoader` queues them automatically. Runtime placeholders are generated only when a matching image key was not loaded.

## Isometric rules

The map uses 128×64 diamond tiles. Grid `col` increases toward screen bottom-right and `row` toward bottom-left; tile centres project from `ISO_ORIGIN` with `x = originX + (col - row) × TILE_WIDTH / 2` and `y = originY + (col + row) × TILE_HEIGHT / 2`. The configured canvas is sized from the projected map bounds so the full grid fits at 1:1 world scale.

Place floors at their tile centres with origin `(0.5, 0.5)`. Anchor standing objects at the tile's bottom vertex with origin `(0.5, 1)`; characters use the tile centre plus `CHARACTER_FOOT_OFFSET` and origin `(0.5, 1)`. Use `placeOnGrid(sprite, position, kind)` for placement. Depth grows with `col + row`; `DepthLayer` keeps floors and floor decor below world objects and UI above them.

## Game loop and state

`GameScene` forwards Phaser's raw frame delta to `SystemManager`. Systems receive a frame delta clamped to 100 ms and scaled by the development-only game speed. Use frame delta for animation-like behavior such as movement and patience; it is not wall-clock time. `TimeService.now()` provides wall-clock milliseconds for long timers. Store a start timestamp and duration for those timers so elapsed time continues while the tab is hidden or the game is paused. Game speed never changes wall-clock timestamps.

To add a system, extend `BaseSystem`, implement `init`, `update(delta)`, and `destroy`, then register it with the scene's `SystemManager` (optionally with a priority; lower values update first). Keep game logic in systems rather than scenes. Systems should read required values through `gameContext.store.select(...)` or `getState()`, and use store actions to change state; never mutate state directly.

To add a store action, add a typed method to `GameStore` that validates its input, replaces the changed state immutably, and notifies subscribers. Emit the corresponding `GameEvents` event through `eventBus` after state is updated, and add its payload type to `GameEventPayloads`. Scenes render store state and forward lifecycle/input events only; they never modify game state themselves.
