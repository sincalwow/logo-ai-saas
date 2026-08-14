import { generateImage } from "./_core/imageGeneration";
import { invokeLLM, listLLMModels } from "./_core/llm";

export const LOGO_VARIANTS = [
  { key: "emblem", label: "几何徽章" },
  { key: "monogram", label: "字母图形" },
  { key: "symbol", label: "抽象符号" },
  { key: "editorial", label: "编辑感标志" },
] as const;

export type LogoVariant = (typeof LOGO_VARIANTS)[number];

export type LogoBrief = {
  brandName: string;
  industry: string;
  style: string;
  colorPalette: string;
  description: string;
};

export const IMAGE_GENERATION_TIMEOUT_MS = 55_000;
export const IMAGE_GENERATION_MAX_ATTEMPTS = 2;

export class ImageGenerationTimeoutError extends Error {
  constructor() {
    super("The image service took too long to respond.");
    this.name = "ImageGenerationTimeoutError";
  }
}

export async function withTimeout<T>(task: Promise<T>, timeoutMs: number): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new ImageGenerationTimeoutError()), timeoutMs);
  });

  try {
    return await Promise.race([task, timeout]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

function wait(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function buildVariantPrompt(expandedPrompt: string, variant: LogoVariant): string {
  const direction = {
    emblem: "a bold geometric emblem with a confident, memorable silhouette",
    monogram: "a refined monogram concept that treats the brand initials as an abstract visual form",
    symbol: "a standalone abstract symbol with strong negative space and immediate recognition",
    editorial: "an editorial-quality identity mark with precise visual rhythm and contemporary art direction",
  }[variant.key];

  return `${expandedPrompt}\n\nVariant direction: ${direction}. Create one finished flat logo composition on a clean solid background. Prioritize a simple scalable mark, balanced proportions, intentional negative space and professional brand-system quality. Avoid mockups, 3D renders, photorealism, gradients, excessive details, illegible pseudo-text, watermarks, UI frames and unrelated objects. Output a single centered logo image only.`;
}

export async function expandLogoPrompt(brief: LogoBrief): Promise<string> {
  const { data: models } = await listLLMModels();
  const model = models.find(candidate => candidate.id === "gpt-5-mini")?.id;
  const response = await invokeLLM({
    model,
    maxTokens: 360,
    messages: [
      {
        role: "system",
        content:
          "You are a senior brand identity art director. Turn the supplied intake into one concise, high-quality image-generation prompt for a professional logo. Preserve the exact brand name, industry, requested style and palette. Describe a simple vector-like symbol-first identity with coherent visual metaphors, clean geometry, balanced negative space and reliable commercial-brand quality. Do not add explanations, headings, quotation marks, image dimensions, mockups, watermarks, or claims you cannot infer. The prompt must be in English because it will be sent to an image model.",
      },
      {
        role: "user",
        content: `Brand name: ${brief.brandName}\nIndustry: ${brief.industry}\nPreferred style: ${brief.style}\nColor palette: ${brief.colorPalette}\nCreative description: ${brief.description}`,
      },
    ],
  });

  const content = response.choices?.[0]?.message?.content;
  if (typeof content !== "string" || content.trim().length < 30) {
    throw new Error("The prompt expansion service returned an incomplete result.");
  }

  return content.trim().replace(/^['"]|['"]$/g, "");
}

async function generateLogoCandidate(expandedPrompt: string, variant: LogoVariant) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= IMAGE_GENERATION_MAX_ATTEMPTS; attempt += 1) {
    try {
      const result = await withTimeout(generateImage({
        prompt: buildVariantPrompt(expandedPrompt, variant),
        model: "MODEL_GPT_IMAGE_2",
        quality: "high",
      }), IMAGE_GENERATION_TIMEOUT_MS);

      if (!result.url) throw new Error("The image service returned no usable image URL.");
      return { variant, imageUrl: result.url };
    } catch (error) {
      lastError = error;
      if (attempt < IMAGE_GENERATION_MAX_ATTEMPTS) await wait(450);
    }
  }

  const message = lastError instanceof Error ? lastError.message : "Unknown image generation error.";
  throw new Error(`Logo candidate ${variant.key} failed after ${IMAGE_GENERATION_MAX_ATTEMPTS} attempts: ${message}`);
}

export async function generateLogoCandidates(expandedPrompt: string) {
  const results = await Promise.allSettled(LOGO_VARIANTS.map(variant => generateLogoCandidate(expandedPrompt, variant)));
  const failed = results.find((result): result is PromiseRejectedResult => result.status === "rejected");
  if (failed) throw failed.reason;
  return results.map(result => (result as PromiseFulfilledResult<{ variant: LogoVariant; imageUrl: string }>).value);
}
