import { boolean, index, int, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * A stored candidate produced by a user's LogoForge generation request.
 * Each row contains the original product inputs, the LLM-refined prompt and a
 * durable Manus Storage image URL so a user can revisit a specific candidate.
 */
export const logoGenerations = mysqlTable(
  "logo_generations",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    requestId: varchar("requestId", { length: 32 }).notNull(),
    brandName: varchar("brandName", { length: 120 }).notNull(),
    industry: varchar("industry", { length: 120 }).notNull(),
    style: varchar("style", { length: 80 }).notNull(),
    colorPalette: varchar("colorPalette", { length: 160 }).notNull(),
    description: text("description").notNull(),
    expandedPrompt: text("expandedPrompt").notNull(),
    variant: varchar("variant", { length: 80 }).notNull(),
    imageUrl: varchar("imageUrl", { length: 1024 }).notNull(),
    isSaved: boolean("isSaved").default(false).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [
    index("logo_generations_user_created_idx").on(table.userId, table.createdAt),
    index("logo_generations_request_idx").on(table.requestId),
  ]
);

export type LogoGeneration = typeof logoGenerations.$inferSelect;
export type InsertLogoGeneration = typeof logoGenerations.$inferInsert;

/** User-owned combinations of the existing visual direction presets. */
export const styleCombos = mysqlTable(
  "style_combos",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    name: varchar("name", { length: 32 }).notNull(),
    presetIds: text("presetIds").notNull(),
    shareToken: varchar("shareToken", { length: 64 }),
    shareActive: boolean("shareActive").default(false).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("style_combos_user_created_idx").on(table.userId, table.createdAt),
    uniqueIndex("style_combos_share_token_uq").on(table.shareToken),
  ]
);

export type StyleCombo = typeof styleCombos.$inferSelect;

/** Request-level state lets the server avoid saving results after cancellation. */
export const logoGenerationRequests = mysqlTable(
  "logo_generation_requests",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    requestId: varchar("requestId", { length: 128 }).notNull(),
    status: mysqlEnum("status", ["processing", "cancelled", "completed", "failed"]).default("processing").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    uniqueIndex("logo_generation_requests_user_request_uq").on(table.userId, table.requestId),
    index("logo_generation_requests_user_status_idx").on(table.userId, table.status),
  ]
);

export type LogoGenerationRequest = typeof logoGenerationRequests.$inferSelect;
