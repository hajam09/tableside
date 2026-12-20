import { getObjectDef, ObjectCategory } from '../../data/objects';
import type { PlacedObjectRecord } from '../../types/gameState';
import type { GridPosition } from '../../types';
import type { GridModel } from '../grid/GridModel';
import { DIRECTION_DELTA } from '../../utils/direction';

export interface Seat {
  id: string;
  chairId: string;
  tableId: string;
  cell: GridPosition;
  reservedBy: string | null;
}

export class SeatingModel {
  private seats: Seat[] = [];

  rebuild(grid: GridModel, records: readonly PlacedObjectRecord[]): void {
    const reservations = new Map(this.seats.map((seat) => [seat.id, seat.reservedBy]));
    const tables = records.filter((record) => getObjectDef(record.defId).category === ObjectCategory.TABLE);
    const chairs = records
      .filter(
        (record) =>
          getObjectDef(record.defId).category === ObjectCategory.CHAIR && record.facing !== null,
      )
      .sort((first, second) => (first.id < second.id ? -1 : first.id > second.id ? 1 : 0));
    const seats: Seat[] = [];
    const countByTable = new Map<string, number>();

    for (const chair of chairs) {
      const direction = chair.facing;
      if (!direction || !grid.getObject(chair.id)) continue;
      const delta = DIRECTION_DELTA[direction];
      const target = { col: chair.origin.col + delta.col, row: chair.origin.row + delta.row };
      const table = tables.find((candidate) => grid.getOccupant(target) === candidate.id);
      if (!table) continue;

      const maxSeats = getObjectDef(table.defId).maxSeats ?? 0;
      const tableSeatCount = countByTable.get(table.id) ?? 0;
      if (tableSeatCount >= maxSeats) continue;
      countByTable.set(table.id, tableSeatCount + 1);
      seats.push({
        id: chair.id,
        chairId: chair.id,
        tableId: table.id,
        cell: { ...chair.origin },
        reservedBy: reservations.get(chair.id) ?? null,
      });
    }

    this.seats = seats;
  }

  getSeatsForTable(tableId: string): Seat[] {
    return this.seats.filter((seat) => seat.tableId === tableId).map(cloneSeat);
  }

  getAllSeats(): Seat[] {
    return this.seats.map(cloneSeat);
  }

  findFreeSeat(tableId?: string): Seat | undefined {
    const seat = this.seats.find(
      (candidate) => candidate.reservedBy === null && (!tableId || candidate.tableId === tableId),
    );
    return seat ? cloneSeat(seat) : undefined;
  }

  reserveSeat(seatId: string, customerId: string): boolean {
    const seat = this.seats.find((candidate) => candidate.id === seatId);
    if (!seat || seat.reservedBy !== null || !customerId) return false;
    seat.reservedBy = customerId;
    return true;
  }

  releaseSeat(seatId: string): void {
    const seat = this.seats.find((candidate) => candidate.id === seatId);
    if (seat) seat.reservedBy = null;
  }

  getSeatForChair(chairId: string): Seat | undefined {
    const seat = this.seats.find((candidate) => candidate.chairId === chairId);
    return seat ? cloneSeat(seat) : undefined;
  }
}

function cloneSeat(seat: Seat): Seat {
  return { ...seat, cell: { ...seat.cell } };
}
