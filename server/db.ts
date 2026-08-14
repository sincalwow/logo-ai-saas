import { and, desc, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertLogoGeneration, InsertUser, logoGenerationRequests, logoGenerations, styleCombos, users } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function saveLogoGenerationRecords(records: InsertLogoGeneration[]): Promise<void> {
  if (records.length === 0) return;

  const db = await getDb();
  if (!db) {
    throw new Error("Database is not available. Your generated logos could not be saved.");
  }

  await db.insert(logoGenerations).values(records);
}

export async function getLogoHistoryForUser(userId: number, savedOnly = false) {
  const db = await getDb();
  if (!db) {
    throw new Error("Database is not available. Please try again shortly.");
  }

  const filters = [eq(logoGenerations.userId, userId)];
  if (savedOnly) filters.push(eq(logoGenerations.isSaved, true));

  return db
    .select()
    .from(logoGenerations)
    .where(and(...filters))
    .orderBy(desc(logoGenerations.createdAt), desc(logoGenerations.id));
}

export async function getLogoGenerationsByRequest(userId: number, requestId: string) {
  const db = await getDb();
  if (!db) {
    throw new Error("Database is not available. Your generated logos could not be retrieved.");
  }

  return db
    .select()
    .from(logoGenerations)
    .where(and(eq(logoGenerations.userId, userId), eq(logoGenerations.requestId, requestId)))
    .orderBy(desc(logoGenerations.id));
}

export async function setLogoSavedState(userId: number, logoId: number, isSaved: boolean): Promise<boolean> {
  const db = await getDb();
  if (!db) {
    throw new Error("Database is not available. Please try again shortly.");
  }

  const result = await db
    .update(logoGenerations)
    .set({ isSaved })
    .where(and(eq(logoGenerations.id, logoId), eq(logoGenerations.userId, userId)));

  return result[0].affectedRows > 0;
}

export async function getStyleCombosForUser(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available. Please try again shortly.");
  return db.select().from(styleCombos).where(eq(styleCombos.userId, userId)).orderBy(desc(styleCombos.updatedAt));
}

export async function createStyleComboForUser(userId: number, name: string, presetIds: string[]) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available. Please try again shortly.");
  const result = await db.insert(styleCombos).values({ userId, name, presetIds: JSON.stringify(presetIds) });
  const id = Number(result[0].insertId);
  const [created] = await db.select().from(styleCombos).where(and(eq(styleCombos.userId, userId), eq(styleCombos.id, id))).limit(1);
  return created;
}

export async function deleteStyleComboForUser(userId: number, comboId: number): Promise<boolean> {
  const db = await getDb();
  if (!db) throw new Error("Database is not available. Please try again shortly.");
  const result = await db.delete(styleCombos).where(and(eq(styleCombos.userId, userId), eq(styleCombos.id, comboId)));
  return result[0].affectedRows > 0;
}

export async function getStyleComboForUser(userId: number, comboId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available. Please try again shortly.");
  const [combo] = await db.select().from(styleCombos).where(and(eq(styleCombos.userId, userId), eq(styleCombos.id, comboId))).limit(1);
  return combo;
}

export async function setStyleComboShare(userId: number, comboId: number, shareActive: boolean, shareToken: string | null) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available. Please try again shortly.");
  const result = await db.update(styleCombos).set({ shareActive, shareToken }).where(and(eq(styleCombos.userId, userId), eq(styleCombos.id, comboId)));
  return result[0].affectedRows > 0;
}

export async function getSharedStyleCombo(shareToken: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available. Please try again shortly.");
  const [combo] = await db.select().from(styleCombos).where(and(eq(styleCombos.shareToken, shareToken), eq(styleCombos.shareActive, true))).limit(1);
  return combo;
}

export async function getLogoGenerationsByIds(userId: number, logoIds: number[]) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available. Please try again shortly.");
  if (logoIds.length === 0) return [];
  return db.select().from(logoGenerations).where(and(eq(logoGenerations.userId, userId), inArray(logoGenerations.id, logoIds)));
}

export async function getUserUsageStats(userId: number, monthlyLimit: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available. Please try again shortly.");
  const rows = await db.select({ requestId: logoGenerations.requestId, createdAt: logoGenerations.createdAt }).from(logoGenerations).where(eq(logoGenerations.userId, userId));
  const requests = Array.from(new Map(rows.map(row => [row.requestId, row.createdAt])).values());
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthlyGenerations = requests.filter(createdAt => createdAt >= monthStart).length;
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(now);
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - (6 - index));
    return day;
  });
  const daily = days.map(day => {
    const nextDay = new Date(day);
    nextDay.setDate(day.getDate() + 1);
    return { date: `${day.getMonth() + 1}/${day.getDate()}`, count: requests.filter(createdAt => createdAt >= day && createdAt < nextDay).length };
  });
  const remaining = Math.max(0, monthlyLimit - monthlyGenerations);
  return { monthlyGenerations, monthlyLimit, remaining, isLow: remaining <= 3, daily };
}

export async function getGenerationRequest(userId: number, requestId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available. Please try again shortly.");
  const [request] = await db.select().from(logoGenerationRequests).where(and(eq(logoGenerationRequests.userId, userId), eq(logoGenerationRequests.requestId, requestId))).limit(1);
  return request;
}

export async function createGenerationRequest(userId: number, requestId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available. Please try again shortly.");
  await db.insert(logoGenerationRequests).values({ userId, requestId, status: "processing" });
}

export async function updateGenerationRequestStatus(userId: number, requestId: string, status: "processing" | "cancelled" | "completed" | "failed") {
  const db = await getDb();
  if (!db) throw new Error("Database is not available. Please try again shortly.");
  const result = await db.update(logoGenerationRequests).set({ status }).where(and(eq(logoGenerationRequests.userId, userId), eq(logoGenerationRequests.requestId, requestId)));
  return result[0].affectedRows > 0;
}
