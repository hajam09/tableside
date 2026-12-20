import { getObjectDef, StationType } from '../../data/objects';
import type { PlacedObjectRecord } from '../../types/gameState';
import type { GridPosition } from '../../types';
import type { GridModel } from '../grid/GridModel';
import { DIRECTION_DELTA, Direction } from '../../utils/direction';

export enum StationStatus {
  READY = 'READY',
  BLOCKED = 'BLOCKED',
}

export interface Station {
  id: string;
  objectId: string;
  type: StationType;
  origin: GridPosition;
  facing: Direction;
  workCell: GridPosition;
  slots: number;
  status: StationStatus;
}

/** Derived station locations and work-cell availability; it owns no serialised state. */
export class StationModel {
  private stations = new Map<string, Station>();

  /**
   * Rebuilds stations from placed records and current grid occupancy, returning changed ids.
   * Multi-tile stations will need to select a work cell from their front edge.
   */
  rebuild(grid: GridModel, records: readonly PlacedObjectRecord[]): string[] {
    const next = new Map<string, Station>();
    for (const record of records) {
      const definition = getObjectDef(record.defId);
      const stationDefinition = definition.station;
      const object = grid.getObject(record.id);
      if (!stationDefinition || !object || record.facing === null) continue;

      const delta = DIRECTION_DELTA[record.facing];
      const workCell = { col: object.origin.col + delta.col, row: object.origin.row + delta.row };
      // Shared work cells remain valid; RG-32 may need cell-sharing rules when cooks are added.
      next.set(record.id, {
        id: record.id,
        objectId: record.id,
        type: stationDefinition.type,
        origin: { ...object.origin },
        facing: record.facing,
        workCell,
        slots: stationDefinition.slots,
        status: grid.isWalkable(workCell) ? StationStatus.READY : StationStatus.BLOCKED,
      });
    }

    const changedIds = new Set<string>();
    for (const [id, station] of next) {
      if (!sameStation(this.stations.get(id), station)) changedIds.add(id);
    }
    for (const id of this.stations.keys()) {
      if (!next.has(id)) changedIds.add(id);
    }
    this.stations = next;
    return [...changedIds];
  }

  getStations(): Station[] {
    return [...this.stations.values()].map(cloneStation);
  }

  getStation(objectId: string): Station | undefined {
    const station = this.stations.get(objectId);
    return station ? cloneStation(station) : undefined;
  }

  getStationsByType(type: StationType): Station[] {
    return this.getStations().filter((station) => station.type === type);
  }

  getStationAtCell(pos: GridPosition): Station | undefined {
    const station = [...this.stations.values()].find(
      (candidate) =>
        candidate.origin.col === pos.col && candidate.origin.row === pos.row,
    );
    return station ? cloneStation(station) : undefined;
  }

  getWorkCell(objectId: string): GridPosition | undefined {
    const station = this.stations.get(objectId);
    return station ? { ...station.workCell } : undefined;
  }

  isUsable(objectId: string): boolean {
    return this.stations.get(objectId)?.status === StationStatus.READY;
  }
}

function sameStation(first: Station | undefined, second: Station): boolean {
  return (
    first !== undefined &&
    first.type === second.type &&
    first.origin.col === second.origin.col &&
    first.origin.row === second.origin.row &&
    first.facing === second.facing &&
    first.workCell.col === second.workCell.col &&
    first.workCell.row === second.workCell.row &&
    first.slots === second.slots &&
    first.status === second.status
  );
}

function cloneStation(station: Station): Station {
  return {
    ...station,
    origin: { ...station.origin },
    workCell: { ...station.workCell },
  };
}
