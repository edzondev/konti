import { integer } from "drizzle-orm/sqlite-core";

/** SQLite has no date type: instants are stored in milliseconds. */
export const instant = (name: string) => integer(name, { mode: "timestamp_ms" });
export const now = () => new Date();
