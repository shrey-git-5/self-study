export function duration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** A moment or length of a video, as 4:05 or 1:02:09. */
export function clock(seconds: number): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = pad(Math.floor(seconds % 60));
  return hours ? `${hours}:${pad(minutes)}:${rest}` : `${minutes}:${rest}`;
}

/** The local calendar date, as YYYY-MM-DD. */
export function isoDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Formats a YYYY-MM-DD date without shifting it to another time zone. */
export function calendarDate(value: string, options: Intl.DateTimeFormatOptions = { dateStyle: "medium" }) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, options);
}

const compact = new Intl.NumberFormat(undefined, { notation: "compact" });

/** A large count in short, such as 1.2M views. */
export const compactPlural = (count: number, noun: string) =>
  `${compact.format(count)} ${noun}${count === 1 ? "" : "s"}`;

export const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;
