import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";
import { z } from "zod";
import { createStyleComboForUser, deleteStyleComboForUser, getSharedStyleCombo, getStyleComboForUser, getStyleCombosForUser, setStyleComboShare } from "../db";
import { protectedProcedure, router } from "../_core/trpc";
import { publicProcedure } from "../_core/trpc";

const presetIdSchema = z.enum(["brutalist", "geometric", "editorial", "retro", "playful", "organic"]);
const comboInputSchema = z.object({
  name: z.string().trim().min(1, "请为组合命名。").max(32),
  presetIds: z.array(presetIdSchema).min(1, "至少选择一个风格。").max(6),
});

function toComboDto(combo: { id: number; name: string; presetIds: string; createdAt: Date; shareToken?: string | null; shareActive?: boolean }) {
  let presetIds: string[] = [];
  try {
    const parsed: unknown = JSON.parse(combo.presetIds);
    if (Array.isArray(parsed)) presetIds = parsed.filter((id): id is string => typeof id === "string" && presetIdSchema.safeParse(id).success);
  } catch {
    presetIds = [];
  }
  return { id: combo.id, name: combo.name, presetIds, createdAt: combo.createdAt, shareActive: combo.shareActive ?? false, shareToken: combo.shareActive ? combo.shareToken ?? null : null };
}

export const styleComboRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => (await getStyleCombosForUser(ctx.user.id)).map(toComboDto)),
  create: protectedProcedure.input(comboInputSchema).mutation(async ({ ctx, input }) => {
    const created = await createStyleComboForUser(ctx.user.id, input.name, Array.from(new Set(input.presetIds)));
    if (!created) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "无法保存此风格组合。" });
    return toComboDto(created);
  }),
  remove: protectedProcedure.input(z.object({ comboId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    const deleted = await deleteStyleComboForUser(ctx.user.id, input.comboId);
    if (!deleted) throw new TRPCError({ code: "NOT_FOUND", message: "未找到此风格组合。" });
    return { success: true };
  }),
  setShare: protectedProcedure.input(z.object({ comboId: z.number().int().positive(), enabled: z.boolean() })).mutation(async ({ ctx, input }) => {
    const combo = await getStyleComboForUser(ctx.user.id, input.comboId);
    if (!combo) throw new TRPCError({ code: "NOT_FOUND", message: "未找到此风格组合。" });
    const shareToken = input.enabled ? combo.shareToken ?? nanoid(32) : null;
    await setStyleComboShare(ctx.user.id, input.comboId, input.enabled, shareToken);
    return { shareToken, shareActive: input.enabled };
  }),
  publicShare: publicProcedure.input(z.object({ token: z.string().min(16).max(64) })).query(async ({ input }) => {
    const combo = await getSharedStyleCombo(input.token);
    if (!combo) throw new TRPCError({ code: "NOT_FOUND", message: "该分享链接不存在或已被撤销。" });
    const dto = toComboDto(combo);
    return { name: dto.name, presetIds: dto.presetIds, createdAt: dto.createdAt };
  }),
  importShared: protectedProcedure.input(z.object({ token: z.string().min(16).max(64) })).mutation(async ({ ctx, input }) => {
    const shared = await getSharedStyleCombo(input.token);
    if (!shared) throw new TRPCError({ code: "NOT_FOUND", message: "该分享链接不存在或已被撤销。" });
    const dto = toComboDto(shared);
    const created = await createStyleComboForUser(ctx.user.id, `${dto.name} · 团队共享`.slice(0, 32), dto.presetIds);
    if (!created) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "无法导入该风格组合。" });
    return toComboDto(created);
  }),
});
