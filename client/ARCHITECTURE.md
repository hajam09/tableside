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
