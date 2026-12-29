import { type Area, AREAS } from "./areas";

/** What a visitor chose on the public site, kept in this tab until they have an account. */
export interface Wanted {
  area: Area | "";
  topic: string;
}

const KEY = "wanted";
const NOTHING: Wanted = { area: "", topic: "" };

export function remember(wanted: Wanted) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(wanted));
  } catch {
    // Storage can be turned off. The question is then simply asked again.
  }
}

export function recall(): Wanted {
  try {
    const { area, topic } = JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Partial<Wanted>;
    return {
      area: area && (area in AREAS || area === "other") ? area : "",
      topic: typeof topic === "string" ? topic.slice(0, 200) : "",
    };
  } catch {
    return NOTHING;
  }
}

export function forget() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}
