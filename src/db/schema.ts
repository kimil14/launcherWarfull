import { sql } from "drizzle-orm";
import { bigint, integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    username: text("username").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["player", "admin"] }).notNull().default("player"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_username_ci").on(sql`lower(${t.username})`),
    uniqueIndex("users_email_ci").on(sql`lower(${t.email})`),
  ],
);

export const sessions = pgTable("sessions", {
  // Seule l'empreinte du jeton est stockée, jamais le jeton lui-même.
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["web", "launcher"] }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const gameFiles = pgTable("game_files", {
  id: serial("id").primaryKey(),
  path: text("path").notNull().unique(),
  sha1: text("sha1").notNull(),
  size: bigint("size", { mode: "number" }).notNull(),
  // always : toujours identique au serveur. once : installé puis laissé au joueur.
  policy: text("policy", { enum: ["always", "once"] }).notNull().default("always"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type GameFile = typeof gameFiles.$inferSelect;
