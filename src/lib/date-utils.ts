export function isSameDateInTimeZone(
  firstTimestamp: number,
  secondTimestamp: number,
  timeZone: string,
) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(firstTimestamp) === formatter.format(secondTimestamp);
}

export function getKoreaTimeBounds(timestamp: number) {
  const offset = 9 * 60 * 60 * 1000;
  const date = new Date(timestamp + offset);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const dayStart = Date.UTC(year, month, date.getUTCDate()) - offset;
  return {
    period: date.toISOString().slice(0, 7),
    dayStart,
    dayEnd: dayStart + 24 * 60 * 60 * 1000,
    monthStart: Date.UTC(year, month, 1) - offset,
    nextMonthStart: Date.UTC(year, month + 1, 1) - offset,
  };
}
