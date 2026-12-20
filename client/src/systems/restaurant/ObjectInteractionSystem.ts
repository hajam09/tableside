import { GameEvents } from '../../constants/events';
import type { GameEventPayloads } from '../../constants/events';
import { getObjectDef } from '../../data/objects';
import type { PlacedObjectRecord } from '../../types/gameState';
import type { GridPosition } from '../../types';
import { BaseSystem } from '../BaseSystem';
import { eventBus } from '../EventBus';
import type { GridModel } from '../grid/GridModel';

type ObjectClickedPayload = GameEventPayloads[GameEvents.OBJECT_CLICKED];

/** Resolves clicks against grid occupancy, avoiding rectangular sprite hit areas. */
export class ObjectInteractionSystem extends BaseSystem {
  constructor(
    private readonly grid: GridModel,
    private readonly getRecord: (
      objectId: string,
    ) => Readonly<PlacedObjectRecord> | undefined,
    private readonly isPlacing: () => boolean,
    private readonly emit: (payload: ObjectClickedPayload) => void = (payload) =>
      eventBus.emit(GameEvents.OBJECT_CLICKED, payload),
    private readonly isModalOpen: () => boolean = () => false,
  ) {
    super();
  }

  init(): void {}

  update(): void {}

  destroy(): void {}

  handleClick(cell: GridPosition | null): void {
    if (!cell || this.isPlacing() || this.isModalOpen()) return;
    const objectId = this.grid.getOccupant(cell);
    if (!objectId) return;
    const record = this.getRecord(objectId);
    if (!record) return;
    const definition = getObjectDef(record.defId);
    this.emit({
      objectId,
      defId: record.defId,
      category: definition.category,
      cell: { ...cell },
    });
  }
}
