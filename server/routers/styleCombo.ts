import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createStyleComboForUser, deleteStyleComboForUser, getStyleCombosForUser } from "../db";
import { protectedProcedure, router } from "../_core/trpc";

const presetIdSchema = z.enum(["brutalist", "geometric", "editorial", "retro", "playful", "organic"]);
const comboInputSchema = z.object({
  name: z.string().trim().min(1, "请为组合命名。").max(32),
  presetIds: z.array(presetIdSchema).min(1, "至少选择一个风格。").max(6),
});

function toComboDto(combo: { id: number; name: string; presetIds: string; createdAt: Date }) {
  let presetIds: string[] = [];
  try {
    const parsed: unknown = JSON.parse(combo.presetIds);
    if (Array.isArray(parsed)) presetIds = parsed.filter((id): id is string => typeof id === "string" && presetIdSchema.safeParse(id).success);
  } catch {
    presetIds = [];
  }
  return { id: combo.id, name: combo.name, presetIds, createdAt: combo.createdAt };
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
});
