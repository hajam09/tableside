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

The state shape is `profile` (restaurant name), `player` (coins, gems, XP and level), `meta`,
`restaurant.objects` (placed objects), `inventory.objects` (owned but unplaced item counts), and
`stats` (earned/spent and lifetime activity counters); cooking and customers are future slices.
State must remain plain JSON data: no class instances, maps or dates. Placed objects and inventory
are distinct—the inventory contains only unplaced objects. All counters are non-negative integers.
`player.xp` is the XP earned into the current level, and `xpForLevel(level)` is the amount needed
to advance to the next level; excess XP carries over. At `MAX_LEVEL`, XP remains zero.

Coin gains/spending and XP gains update their matching lifetime stats in the same store action;
object-sale refunds count as coin earnings. Other activity counters use `incrementStat`. When
adding a store action, implement input validation and immutable state replacement, add any event
and payload needed by listeners, expose a pure selector when useful, and add tests for success,
failure, events, and JSON round-tripping.

## Grid system

`GridModel` is the pure source of truth for cell state and object occupancy; `GridRenderer` only renders that model and handles visual previews. The model stores cells as `cells[row][col]`, with positions expressed as `{ col, row }`. A footprint origin is its smallest col and row; it extends toward increasing col and row. Orientation `1` rotates 90 degrees by swapping footprint cols and rows. `getFrontCell` selects the covered cell with the greatest `col + row` for depth sorting.

Grid objects are identified by string ids and carry a footprint plus a `blocksMovement` flag. Add a new object type by describing its footprint and whether it blocks movement in `GridObjectInfo`; placement, movement, collision, and walkability remain model rules. Render the placed view separately, using `getFrontCell` for its isometric depth. `GridSystem` owns the model and renderer and is registered with `SystemManager`; scenes should use its facade rather than implementing grid rules.

## Placeable objects and seating

Object definitions live in `data/objects.ts`; `GameStore.restaurant.objects` holds serialisable `PlacedObjectRecord` values as the source of truth. `RestaurantSystem` derives grid occupancy and rendered entities from these records, so rebuilds (and future save loading) never serialize sprites or grid internals. `GridModel` and entity views are projections of the store, not alternate sources of truth.

Chair facings use the screen-relative isometric convention in `utils/direction.ts`: `SE = (col + 1, row)`, `SW = (col, row + 1)`, `NW = (col - 1, row)`, and `NE = (col, row - 1)`. A chair is a seat only when the cell it faces belongs to a table; table capacity is applied in stable chair-id order. Chairs share front/back placeholder textures for mirrored directions, with `flipX` handling the mirror.

To add a placeable type, add a typed definition and texture key, map its category to an entity in `EntityFactory`, and provide any category-specific view behavior there. `RestaurantSystem` stays generic: it checks definitions, persists a record, places the matching footprint in the grid, and delegates entity construction to the factory. Seating is pure logic in `SeatingModel` and has no Phaser dependency.

Stations are derived from station definitions in the object catalog and placed-object records. Their work cell is the adjacent grid cell in the station's facing direction; a station is ready only when that cell is walkable. To add a station, add its catalog entry with a station type and positive slot count, add a `StationType` member and placeholder/real texture, and register its entity category in `EntityFactory`. Station work cells may currently be shared; cook occupancy rules can refine this later. Grid-based clicks are resolved through `ObjectInteractionSystem` and published as `OBJECT_CLICKED`, carrying the object id, definition id, category, and clicked cell; no sprite rectangle hit areas are used.

## Camera

The camera controller stores its centre in world coordinates and applies it with Phaser's `centerOn`; scroll coordinates are only an implementation detail at that boundary. Zoom anchoring and clamping use the main camera's logical viewport dimensions, while Phaser pointer coordinates are expected in those same scene-space pixels (the configured Scale FIT only scales the canvas presentation). The picker converts through the camera's current midpoint and zoom directly so it uses this frame's centre before Phaser rebuilds its render matrix; this assumes the gameplay camera is not rotated. World objects, grid highlights, ghosts, and markers use the GameScene camera. Debug text and toasts belong to UIScene, use its independent camera, and stay screen-fixed.

The camera is constrained to the isometric map's inscribed diamond expanded by `CAMERA.MAP_PADDING`, not to the rectangular map bounds. If the visible world width or height is at least the padded map dimension on that axis, the centre is locked to the map centre on that axis; otherwise an outside centre is projected back along its line to the diamond. Camera updates opt into paused frames with `BaseSystem.runWhenPaused`, so input remains responsive while gameplay is paused.

| Input | Action |
|---|---|
| Mouse wheel | Smooth zoom around the pointer; each notch changes the target by 10% |
| `+` / `-` | Zoom toward / away from the screen centre |
| Arrow keys | Pan at a constant apparent speed; diagonal movement is normalized |
| Middle-button drag | Pan |
| `Space` + left drag | Pan |
| Left drag in IDLE mode | Pan after moving more than the drag threshold |
| `Home` | Smoothly return to the initial centre and zoom |

A pointer gesture that moves beyond the drag threshold is never treated as a click, including while placing objects. Plain left clicks in IDLE and PLACING modes retain their normal interaction. Later systems should call `CameraController.focusOn(gridPositionOrWorldPoint, { zoom, durationMs })` to focus the view and `setEnabled(false)` while a modal needs to capture camera input; user pan or zoom cancels an active focus transition.

## Static game data

Static catalogs live in `src/data`, use typed object literals with `as const satisfies Record<string, Definition>`, and derive their id union from catalog keys. Keep definitions and pure lookup/filter helpers out of scenes; scenes should consume the catalog or helper APIs rather than duplicate data. Add a recipe by adding a typed entry to `data/recipes.ts`, declaring its `dish_<id>` image key in `data/assetManifest.ts`, and running the catalog tests. Recipe durations are always milliseconds (`Milliseconds`); use `seconds`, `minutes`, or `hours` from `utils/time.ts` for readable values. Recipes remain static data: unlock availability derives from player level and is not stored in `GameState`.

Placeable/shop items extend the same `ObjectDefinition` catalog in `data/objects.ts`; it owns the display name and description, category/tab, footprint, movement blocking, coin cost, unlock level, texture and icon keys, sort order, optional tint/ambience, and table-seat or station-slot metadata. `purchasable` is explicit per item. Placeholder variants should reuse a base texture and define a tint instead of introducing a new texture; unique silhouettes such as the family table, plant, lamp and fountain use a catalog texture key. To add an item, add its catalog entry, add its `icon_<id>` key to `data/assetManifest.ts`, provide a texture key only when needed, and run catalog, placement and entity tests. `getShopTab` determines placement in TABLES, CHAIRS, KITCHEN or DECOR; future station categories belong in KITCHEN. Unlocks derive from player level and are never stored in `GameState`.

## Cooking

`GameState.cooking.jobs` stores plain `CookingJob` records: job/station ids, burner slot,
recipe id, start timestamp, duration snapshot, ingredient cost paid, and status. The lifecycle is
`COOKING -> READY -> collected` here; `BURNT` and its separate clear action follow in RG-15.
Timers never store countdowns
or a ready timestamp: ready time is derived as `startedAt + durationMs`. Progress and time since
ready derive from `TimeService.now()`, so tab hiding, pausing, and game-speed changes do not alter
elapsed wall-clock time. Recipe duration and ingredient cost are snapshotted when a job starts.

`CookingSystem` applies the pure rules in `cookingRules.ts` in this order: station exists, object
is a station, station is usable (not blocked), recipe matches station type, recipe is unlocked,
free burner exists, then coins are sufficient. It spends the ingredient cost before persisting a
job and reverses the spend and matching statistic if job creation unexpectedly fails. The
temporary `RecipePickerPanel` reads recipes and state and starts jobs through the system;
`CookingIndicatorSystem` renders pooled world-space icons and progress derived each frame.

Completion detection caches the earliest `readyAt` among COOKING jobs. Updates do O(1) work while
that time is in the future; when due, one pass reads the wall clock once, orders all due jobs by
ready time and id, and idempotently transitions each to READY. The pass also runs on scene/state
rebuild and after tab/game resume, catching up every job that finished while the player was away.
This intentionally uses no `setTimeout` or `setInterval`: browsers throttle background timers, but
the wall-clock timestamp remains exact and the resume catch-up pass detects every due job.
Individual `COOKING_FINISHED` events precede a single `COOKING_CATCHUP` event for offline finishes.
READY jobs continue occupying their burners until RG-14 adds collection. `GameContext.ui.modalOpen`
blocks world, placement, and camera input while the picker is open.

Collected dishes move atomically from a READY stove job into `GameState.dishes.stock`, which stores
positive per-recipe counts rather than individual dish records. The stock has a capacity exposed
through `getDishStockCapacity()` so future upgrades can raise it. Collection removes the job and
increments stock in one state update; a full counter leaves the dish READY on its stove slot.
Collection emits `DISH_COLLECTED`, `COOKING_JOBS_CHANGED`, then `DISH_STOCK_CHANGED`, all after
the update. The temporary station click handler collects READY dishes first (oldest first), then
opens the recipe panel on a later click; the panel also has explicit collect actions. RG-20 will
consume stock when serving customers.
