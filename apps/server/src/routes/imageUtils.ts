/**
 * Shared image download, parsing, and buffer-resolution utilities
 * used by generation and module02 routes.
 */

export type ImageExtension = "png" | "jpg" | "webp";

export function extensionFromContentType(contentType: string): ImageExtension {
  if (contentType.includes("jpeg") || contentType.includes("jpg")) {
    return "jpg";
  }
  if (contentType.includes("webp")) {
    return "webp";
  }
  return "png";
}

export function parseDataUrlImage(source: string): { buffer: Buffer; extension: ImageExtension } {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(source);
  if (!match) {
    throw new Error("OpenRouter 返回的图片 data URL 无法解析。");
  }
  return {
    buffer: Buffer.from(match[2] ?? "", "base64"),
    extension: extensionFromContentType(match[1] ?? "image/png")
  };
}

export function buildProviderDownloadHeaders(url: string, apiKey?: string): HeadersInit | undefined {
  try {
    const parsed = new URL(url);
    if (apiKey && (parsed.hostname === "openrouter.ai" || parsed.hostname.endsWith(".openrouter.ai"))) {
      return { Authorization: `Bearer ${apiKey}` };
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export async function resolveImageBuffer(source: string, apiKey?: string): Promise<{ buffer: Buffer; extension: ImageExtension }> {
  if (source.startsWith("data:")) {
    return parseDataUrlImage(source);
  }
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(source) && source.length > 64) {
    return {
      buffer: Buffer.from(source, "base64"),
      extension: "png"
    };
  }
  const response = await fetch(source, {
    headers: buildProviderDownloadHeaders(source, apiKey)
  });
  if (!response.ok) {
    throw new Error(`下载生成图片失败：${response.status}`);
  }
  const contentType = response.headers.get("content-type") ?? "";
  return {
    buffer: Buffer.from(await response.arrayBuffer()),
    extension: extensionFromContentType(contentType)
  };
}

export function extractImageSource(response: unknown): string | undefined {
  const direct = findImageStringValue(response, ["imageUrl", "image_url", "url", "b64_json"]);
  if (direct) {
    return direct;
  }
  if (!response || typeof response !== "object") {
    return undefined;
  }
  const record = response as Record<string, unknown>;
  for (const key of ["message", "image", "image_url", "result"]) {
    const source = extractImageSource(record[key]);
    if (source) {
      return source;
    }
  }
  for (const key of ["choices", "images", "data"]) {
    const values = record[key];
    if (!Array.isArray(values)) {
      continue;
    }
    for (const value of values) {
      const source = extractImageSource(value);
      if (source) {
        return source;
      }
    }
  }
  return undefined;
}

function findImageStringValue(value: unknown, keys: readonly string[]): string | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  for (const key of keys) {
    const item = record[key];
    if (typeof item === "string" && item.trim().length > 0) {
      return item;
    }
  }
  for (const key of ["message", "image_url", "image", "data", "result"]) {
    const found = findImageStringValue(record[key], keys);
    if (found) {
      return found;
    }
  }
  return undefined;
}
