import {
  APICallError,
  NoObjectGeneratedError,
  Output,
  generateText,
  type LanguageModel,
  type ModelMessage,
} from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { z } from "zod";
import type { AIMeta, AIProviderId } from "@/lib/schema";

export type LiveProviderId = Exclude<AIProviderId, "heuristic">;

export interface ProviderCandidate {
  id: LiveProviderId;
  modelId: string;
  model: LanguageModel;
  supportsVision: boolean;
}

export interface ProviderStatus {
  activeMode: "ai" | "heuristic_fallback";
  primaryProvider: AIProviderId;
  primaryModelId: string;
  supportsVision: boolean;
  configuredProviders: Array<{
    id: LiveProviderId;
    modelId: string;
    supportsVision: boolean;
  }>;
  envMode: string;
}

const DEFAULT_GOOGLE_MODEL = "gemini-2.5-flash";
const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";
const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434/v1";
const DEFAULT_OLLAMA_MODEL = "llama3.2";

function normalizeEnvMode(): string {
  const raw = (process.env.AI_PROVIDER ?? "auto").trim().toLowerCase();
  if (["auto", "google", "groq", "ollama", "heuristic"].includes(raw)) {
    return raw;
  }
  return "auto";
}

function buildGoogleCandidates(): ProviderCandidate[] {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  if (!apiKey) return [];
  const modelId = process.env.GOOGLE_MODEL?.trim() || DEFAULT_GOOGLE_MODEL;
  const google = createGoogleGenerativeAI({ apiKey });
  return [
    {
      id: "google",
      modelId,
      model: google(modelId),
      supportsVision: true,
    },
  ];
}

function buildGroqCandidates(requiresVision: boolean): ProviderCandidate[] {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) return [];
  const groq = createGroq({ apiKey });
  const textModelId = process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
  const visionModelId = process.env.GROQ_VISION_MODEL?.trim();

  const list: ProviderCandidate[] = [];
  if (requiresVision && visionModelId) {
    list.push({
      id: "groq",
      modelId: visionModelId,
      model: groq(visionModelId),
      supportsVision: true,
    });
  }
  list.push({
    id: "groq",
    modelId: textModelId,
    model: groq(textModelId),
    supportsVision: false,
  });
  return list;
}

function buildOllamaCandidates(
  requiresVision: boolean,
  forceInclude: boolean
): ProviderCandidate[] {
  const configuredUrl = process.env.OLLAMA_BASE_URL?.trim();
  if (!configuredUrl && !forceInclude) return [];
  const baseURL = configuredUrl || DEFAULT_OLLAMA_BASE_URL;
  const textModelId = process.env.OLLAMA_MODEL?.trim() || DEFAULT_OLLAMA_MODEL;
  const visionModelId = process.env.OLLAMA_VISION_MODEL?.trim();

  const ollama = createOpenAICompatible({
    name: "ollama",
    baseURL,
    supportsStructuredOutputs: true,
  });

  const list: ProviderCandidate[] = [];
  if (requiresVision && visionModelId) {
    list.push({
      id: "ollama",
      modelId: visionModelId,
      model: ollama(visionModelId),
      supportsVision: true,
    });
  }
  list.push({
    id: "ollama",
    modelId: textModelId,
    model: ollama(textModelId),
    supportsVision: false,
  });
  return list;
}

/**
 * Resolves an ordered failover list of configured $0 AI providers.
 * When `requiresVision` is true, vision-capable candidates are prioritized first,
 * followed by text-only candidates so 429 rate limits still succeed gracefully.
 */
export function resolveCandidates(options?: {
  requiresVision?: boolean;
}): ProviderCandidate[] {
  const requiresVision = options?.requiresVision ?? false;
  const envMode = normalizeEnvMode();

  if (envMode === "heuristic") {
    return [];
  }

  let candidates: ProviderCandidate[] = [];

  if (envMode === "google") {
    candidates = buildGoogleCandidates();
  } else if (envMode === "groq") {
    candidates = buildGroqCandidates(requiresVision);
  } else if (envMode === "ollama") {
    candidates = buildOllamaCandidates(requiresVision, true);
  } else {
    candidates = [
      ...buildGoogleCandidates(),
      ...buildGroqCandidates(requiresVision),
      ...buildOllamaCandidates(requiresVision, false),
    ];
  }

  if (requiresVision) {
    const visionFirst = candidates.filter((c) => c.supportsVision);
    const textFallback = candidates.filter((c) => !c.supportsVision);
    return [...visionFirst, ...textFallback];
  }

  return candidates;
}

/**
 * Safe provider status summary for UI badges & diagnostics (never exposes secrets).
 */
export function getProviderStatus(): ProviderStatus {
  const envMode = normalizeEnvMode();
  const candidates = resolveCandidates({ requiresVision: true });

  const deduped = candidates.filter(
    (candidate, index, arr) =>
      arr.findIndex(
        (other) =>
          other.id === candidate.id && other.modelId === candidate.modelId
      ) === index
  );

  if (deduped.length === 0) {
    return {
      activeMode: "heuristic_fallback",
      primaryProvider: "heuristic",
      primaryModelId: "heuristic-v1",
      supportsVision: false,
      configuredProviders: [],
      envMode,
    };
  }

  const primary = deduped[0];
  return {
    activeMode: "ai",
    primaryProvider: primary.id,
    primaryModelId: primary.modelId,
    supportsVision: deduped.some((c) => c.supportsVision),
    configuredProviders: deduped.map((c) => ({
      id: c.id,
      modelId: c.modelId,
      supportsVision: c.supportsVision,
    })),
    envMode,
  };
}

function summarizeProviderError(error: unknown): string {
  if (APICallError.isInstance(error)) {
    const status = error.statusCode ? `HTTP ${error.statusCode}` : "API error";
    return `${status}: ${error.message}`;
  }
  if (NoObjectGeneratedError.isInstance(error)) {
    return `Structured output validation failed: ${error.message}`;
  }
  if (error instanceof Error) {
    if (error.name === "AbortError" || error.name === "TimeoutError") {
      return "Provider timed out";
    }
    return error.message;
  }
  return "Unknown AI provider failure";
}

/**
 * Executes a single-turn structured generation using AI SDK v7 `generateText` +
 * `Output.object({ schema })` across configured $0 providers with automatic
 * failover and a deterministic zero-key heuristic fallback.
 */
export async function runStructuredWithFallback<T extends z.ZodType>(options: {
  schema: T;
  system: string;
  buildMessages: (supportsVision: boolean) => ModelMessage[];
  requiresVision?: boolean;
  timeoutMs?: number;
  fallback: (reason: string) => z.infer<T>;
}): Promise<{ data: z.infer<T>; meta: AIMeta }> {
  const requiresVision = options.requiresVision ?? false;
  const timeoutMs = options.timeoutMs ?? 25_000;
  const candidates = resolveCandidates({ requiresVision });

  if (candidates.length === 0) {
    const reason =
      normalizeEnvMode() === "heuristic"
        ? "Heuristic mode selected via AI_PROVIDER=heuristic"
        : "No free-tier AI API key configured — running in $0 Zero-Key Heuristic mode";
    return {
      data: options.fallback(reason),
      meta: {
        provider: "heuristic",
        modelId: "heuristic-v1",
        mode: "heuristic_fallback",
        visionUsed: false,
        fallbackReason: reason,
        generatedAt: new Date().toISOString(),
      },
    };
  }

  let lastReason = "All configured AI providers failed";

  for (const candidate of candidates) {
    try {
      const messages = options.buildMessages(candidate.supportsVision);
      const result = await generateText({
        model: candidate.model,
        output: Output.object({ schema: options.schema }),
        system: options.system,
        messages,
        maxRetries: 1,
        abortSignal: AbortSignal.timeout(timeoutMs),
      });

      const parsed = options.schema.parse(result.output);
      return {
        data: parsed,
        meta: {
          provider: candidate.id,
          modelId: candidate.modelId,
          mode: "ai",
          visionUsed: requiresVision && candidate.supportsVision,
          generatedAt: new Date().toISOString(),
        },
      };
    } catch (error) {
      lastReason = `${candidate.id}/${candidate.modelId} — ${summarizeProviderError(error)}`;
    }
  }

  return {
    data: options.fallback(lastReason),
    meta: {
      provider: "heuristic",
      modelId: "heuristic-v1",
      mode: "heuristic_fallback",
      visionUsed: false,
      fallbackReason: lastReason,
      generatedAt: new Date().toISOString(),
    },
  };
}
