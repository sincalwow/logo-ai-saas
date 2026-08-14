import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({
  expandLogoPrompt: vi.fn(),
  generateLogoCandidates: vi.fn(),
  getLogoGenerationsByRequest: vi.fn(),
  getLogoHistoryForUser: vi.fn(),
  saveLogoGenerationRecords: vi.fn(),
  setLogoSavedState: vi.fn(),
}));

vi.mock("./logoGenerator", () => ({
  expandLogoPrompt: mocks.expandLogoPrompt,
  generateLogoCandidates: mocks.generateLogoCandidates,
}));

vi.mock("./db", () => ({
  getLogoGenerationsByRequest: mocks.getLogoGenerationsByRequest,
  getLogoHistoryForUser: mocks.getLogoHistoryForUser,
  saveLogoGenerationRecords: mocks.saveLogoGenerationRecords,
  setLogoSavedState: mocks.setLogoSavedState,
}));

import { appRouter } from "./routers";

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
    mocks.getLogoGenerationsByRequest.mockResolvedValue([
      { id: 1, variant: "几何徽章", imageUrl: "/manus-storage/1.png", isSaved: false },
      { id: 2, variant: "字母图形", imageUrl: "/manus-storage/2.png", isSaved: false },
      { id: 3, variant: "抽象符号", imageUrl: "/manus-storage/3.png", isSaved: false },
      { id: 4, variant: "编辑感标志", imageUrl: "/manus-storage/4.png", isSaved: false },
    ]);

    const result = await appRouter.createCaller(createUserContext(42)).logo.generate(logoBrief);

    expect(result.candidates).toHaveLength(4);
    expect(mocks.saveLogoGenerationRecords).toHaveBeenCalledTimes(1);
    const persistedRecords = mocks.saveLogoGenerationRecords.mock.calls[0][0];
    expect(persistedRecords).toHaveLength(4);
    expect(persistedRecords.every((record: { userId: number }) => record.userId === 42)).toBe(true);
    expect(mocks.getLogoGenerationsByRequest).toHaveBeenCalledWith(42, expect.any(String));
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
