export function duration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** Formats a YYYY-MM-DD date without shifting it to another time zone. */
export function calendarDate(value: string, options: Intl.DateTimeFormatOptions = { dateStyle: "medium" }) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, options);
}

export const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;
