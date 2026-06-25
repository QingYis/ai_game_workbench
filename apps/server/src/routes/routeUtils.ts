/**
 * Shared route-level helpers used across generation and module02 routes.
 */

import type { LocalCodexImageGenerationResult } from "../providers/localCodex";
import { OpenRouterError } from "../providers/openRouter";
import { OpenAiImagesError } from "../providers/openAiImages";
import { ApimartVideoError } from "../providers/apimartVideo";
import type { ProviderRequestAuth } from "../providerSettings";

export function readHeaderString(headers: Record<string, unknown>, name: string): string | undefined {
  const value = headers[name];
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  if (Array.isArray(value) && typeof value[0] === "string" && value[0].trim()) {
    return value[0].trim();
  }
  return undefined;
}

export function readProviderRequestAuth(headers: Record<string, unknown>): ProviderRequestAuth {
  return {
    providerId: readHeaderString(headers, "x-ai-provider-id"),
    apiKey: readHeaderString(headers, "x-ai-provider-api-key")
  };
}

export function localCodexResultToProviderResponse(result: LocalCodexImageGenerationResult): Record<string, unknown> {
  return {
    ...result.providerResponse,
    imageUrl: `data:image/${result.extension};base64,${result.buffer.toString("base64")}`
  };
}

export function sendGenerationError(
  error: unknown,
  reply: { code: (statusCode: number) => { send: (body: unknown) => unknown } }
) {
  if (error instanceof OpenRouterError) {
    return reply.code(error.statusCode).send({
      error: error.message,
      providerStatus: error.statusCode
    });
  }
  if (error instanceof OpenAiImagesError) {
    return reply.code(error.statusCode).send({
      error: error.message,
      providerStatus: error.statusCode
    });
  }
  if (error instanceof ApimartVideoError) {
    return reply.code(error.statusCode).send({
      error: error.message,
      providerStatus: error.statusCode
    });
  }
  if (error instanceof Error) {
    return reply.code(500).send({
      error: error.message
    });
  }
  return reply.code(500).send({
    error: String(error)
  });
}
