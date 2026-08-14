import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({
  createLogoArchive: vi.fn(),
  createGenerationRequest: vi.fn(),
  expandLogoPrompt: vi.fn(),
  generateLogoCandidates: vi.fn(),
  getGenerationRequest: vi.fn(),
  getLogoGenerationsByRequest: vi.fn(),
  getLogoHistoryForUser: vi.fn(),
  getUserUsageStats: vi.fn(),
  saveLogoGenerationRecords: vi.fn(),
  setLogoSavedState: vi.fn(),
  updateGenerationRequestStatus: vi.fn(),
}));

vi.mock("./logoGenerator", () => ({
  expandLogoPrompt: mocks.expandLogoPrompt,
  generateLogoCandidates: mocks.generateLogoCandidates,
}));

vi.mock("./archiveExport", () => ({
  createLogoArchive: mocks.createLogoArchive,
}));

vi.mock("./db", () => ({
  createGenerationRequest: mocks.createGenerationRequest,
  getGenerationRequest: mocks.getGenerationRequest,
  getLogoGenerationsByRequest: mocks.getLogoGenerationsByRequest,
  getLogoHistoryForUser: mocks.getLogoHistoryForUser,
  getUserUsageStats: mocks.getUserUsageStats,
  saveLogoGenerationRecords: mocks.saveLogoGenerationRecords,
  setLogoSavedState: mocks.setLogoSavedState,
  updateGenerationRequestStatus: mocks.updateGenerationRequestStatus,
}));

import { appRouter } from "./routers";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getUserUsageStats.mockResolvedValue({ remaining: 24 });
});

function createUserContext(userId: number): TrpcContext {
  return {
    user: {
      id: userId,
      openId: `user-${userId}`,
      name: "Test User",
      email: "test@example.com",
      loginMethod: "manus",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

const logoBrief = {
  brandName: "Kite",
  industry: "Travel",
  style: "Geometric",
  colorPalette: "Cobalt and ivory",
  description: "A confident travel platform for curious independent explorers.",
};

describe("logo route data isolation", () => {
  it("persists exactly four generated candidates under the calling user", async () => {
    mocks.expandLogoPrompt.mockResolvedValue("Refined image prompt");
    mocks.generateLogoCandidates.mockResolvedValue([
      { variant: { key: "emblem", label: "几何徽章" }, imageUrl: "/manus-storage/1.png" },
      { variant: { key: "monogram", label: "字母图形" }, imageUrl: "/manus-storage/2.png" },
      { variant: { key: "symbol", label: "抽象符号" }, imageUrl: "/manus-storage/3.png" },
      { variant: { key: "editorial", label: "编辑感标志" }, imageUrl: "/manus-storage/4.png" },
    ]);
    mocks.saveLogoGenerationRecords.mockResolvedValue(undefined);
    mocks.getLogoGenerationsByRequest.mockResolvedValueOnce([]).mockResolvedValueOnce([
      { id: 1, variant: "几何徽章", imageUrl: "/manus-storage/1.png", isSaved: false },
      { id: 2, variant: "字母图形", imageUrl: "/manus-storage/2.png", isSaved: false },
      { id: 3, variant: "抽象符号", imageUrl: "/manus-storage/3.png", isSaved: false },
      { id: 4, variant: "编辑感标志", imageUrl: "/manus-storage/4.png", isSaved: false },
    ]);
    mocks.getGenerationRequest.mockResolvedValue(undefined);
    mocks.createGenerationRequest.mockResolvedValue(undefined);
    mocks.updateGenerationRequestStatus.mockResolvedValue(true);

    const result = await appRouter.createCaller(createUserContext(42)).logo.generate({ ...logoBrief, clientRequestId: "logoforge-stable-request-42" });

    expect(result.candidates).toHaveLength(4);
    expect(mocks.saveLogoGenerationRecords).toHaveBeenCalledTimes(1);
    const persistedRecords = mocks.saveLogoGenerationRecords.mock.calls[0][0];
    expect(persistedRecords).toHaveLength(4);
    expect(persistedRecords.every((record: { userId: number }) => record.userId === 42)).toBe(true);
    expect(mocks.getLogoGenerationsByRequest).toHaveBeenNthCalledWith(1, 42, "logoforge-stable-request-42");
  });

  it("returns completed candidates without regenerating when a retry repeats its request ID", async () => {
    const storedCandidates = [{ id: 10, variant: "几何徽章", imageUrl: "/manus-storage/reused.png", isSaved: true, expandedPrompt: "Persisted prompt" }];
    mocks.getLogoGenerationsByRequest.mockResolvedValue(storedCandidates);

    const result = await appRouter.createCaller(createUserContext(42)).logo.generate({ ...logoBrief, clientRequestId: "logoforge-completed-request-42" });

    expect(result.reusedExistingResult).toBe(true);
    expect(result.candidates).toEqual(storedCandidates);
    expect(mocks.expandLogoPrompt).not.toHaveBeenCalled();
    expect(mocks.generateLogoCandidates).not.toHaveBeenCalled();
  });

  it("cancels only the calling user's active request", async () => {
    mocks.getGenerationRequest.mockResolvedValue({ status: "processing" });
    mocks.updateGenerationRequestStatus.mockResolvedValue(true);

    const result = await appRouter.createCaller(createUserContext(77)).logo.cancel({ clientRequestId: "logoforge-processing-request-77" });

    expect(result).toEqual({ success: true });
    expect(mocks.getGenerationRequest).toHaveBeenCalledWith(77, "logoforge-processing-request-77");
    expect(mocks.updateGenerationRequestStatus).toHaveBeenCalledWith(77, "logoforge-processing-request-77", "cancelled");
  });

  it("exports only selected IDs under the calling user's account", async () => {
    mocks.createLogoArchive.mockResolvedValue({ url: "/manus-storage/exports/test.zip", filename: "test.zip", count: 2 });

    const result = await appRouter.createCaller(createUserContext(77)).logo.exportArchive({ logoIds: [5, 8] });

    expect(mocks.createLogoArchive).toHaveBeenCalledWith(77, [5, 8]);
    expect(result).toMatchObject({ filename: "test.zip", count: 2 });
  });

  it("scopes history and save-state actions to the calling user", async () => {
    mocks.getLogoHistoryForUser.mockResolvedValue([]);
    mocks.setLogoSavedState.mockResolvedValue(true);
    const caller = appRouter.createCaller(createUserContext(77));

    await caller.logo.history({ savedOnly: true });
    await caller.logo.setSaved({ logoId: 99, isSaved: true });

    expect(mocks.getLogoHistoryForUser).toHaveBeenCalledWith(77, true);
    expect(mocks.setLogoSavedState).toHaveBeenCalledWith(77, 99, true);
  });
});
