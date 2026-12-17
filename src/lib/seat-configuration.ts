export const ROOM_COUNT = 8;

export function roomCapacity(roomNumber: number) {
  return roomNumber <= 4 ? 10 : 6;
}

export const TOTAL_SEATS = Array.from(
  { length: ROOM_COUNT },
  (_, index) => roomCapacity(index + 1),
).reduce((total, capacity) => total + capacity, 0);
