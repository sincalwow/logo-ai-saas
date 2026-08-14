import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";
import { z } from "zod";
import { getLogoGenerationsByRequest, getLogoHistoryForUser, saveLogoGenerationRecords, setLogoSavedState } from "../db";
import { expandLogoPrompt, generateLogoCandidates } from "../logoGenerator";
import { protectedProcedure, router } from "../_core/trpc";

const logoBriefSchema = z.object({
  brandName: z.string().trim().min(2, "请输入至少 2 个字符的品牌名称。").max(120),
  industry: z.string().trim().min(2, "请输入所属行业。").max(120),
  style: z.string().trim().min(2, "请选择或输入偏好风格。").max(80),
  colorPalette: z.string().trim().min(2, "请输入偏好的配色。").max(160),
  description: z.string().trim().min(8, "请补充至少 8 个字符的创意描述。").max(800),
  clientRequestId: z.string().trim().min(12).max(128).optional(),
});

export const logoRouter = router({
  generate: protectedProcedure.input(logoBriefSchema).mutation(async ({ ctx, input }) => {
    const { clientRequestId, ...brief } = input;
    const requestId = clientRequestId ?? nanoid(16);
    const existingCandidates = clientRequestId ? await getLogoGenerationsByRequest(ctx.user.id, requestId) : [];
    if (existingCandidates.length > 0) {
      return {
        requestId,
        expandedPrompt: existingCandidates[0].expandedPrompt,
        candidates: existingCandidates,
        reusedExistingResult: true,
      };
    }

    const expandedPrompt = await expandLogoPrompt(brief);
    const candidates = await generateLogoCandidates(expandedPrompt);

    if (candidates.length === 0) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "这次出图没有成功完成，请稍后重新生成。",
      });
    }

    await saveLogoGenerationRecords(
      candidates.map(candidate => ({
        userId: ctx.user.id,
        requestId,
        ...brief,
        expandedPrompt,
        variant: candidate.variant.label,
        imageUrl: candidate.imageUrl,
        isSaved: false,
      }))
    );

    const storedCandidates = await getLogoGenerationsByRequest(ctx.user.id, requestId);

    return {
      requestId,
      expandedPrompt,
      candidates: storedCandidates,
      reusedExistingResult: false,
    };
  }),

  history: protectedProcedure
    .input(z.object({ savedOnly: z.boolean().default(false) }).default({ savedOnly: false }))
    .query(({ ctx, input }) => getLogoHistoryForUser(ctx.user.id, input.savedOnly)),

  setSaved: protectedProcedure
    .input(z.object({ logoId: z.number().int().positive(), isSaved: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const updated = await setLogoSavedState(ctx.user.id, input.logoId, input.isSaved);
      if (!updated) {
        throw new TRPCError({ code: "NOT_FOUND", message: "未找到该 Logo，或您没有访问权限。" });
      }
      return { success: true };
    }),
});
