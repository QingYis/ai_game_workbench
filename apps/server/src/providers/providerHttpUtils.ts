/**
 * Shared HTTP and JSON-response utilities used by multiple provider clients.
 */

export function parseJsonBody(body: string): unknown {
  if (!body) {
    return null;
  }
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

export function findStringValue(
  value: unknown,
  keys: readonly string[],
  recurseKeys: readonly string[] = ["data", "result", "error"]
): string | undefined {
  if (!value) {
    return undefined;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findStringValue(item, keys, recurseKeys);
      if (found) {
        return found;
      }
    }
    return undefined;
  }
  if (typeof value !== "object") {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  for (const key of keys) {
    const item = record[key];
    if (typeof item === "string" && item.trim().length > 0) {
      return item.trim();
    }
    if (Array.isArray(item)) {
      const found = item.find(
        (entry): entry is string => typeof entry === "string" && entry.trim().length > 0
      );
      if (found) {
        return found.trim();
      }
    }
  }
  for (const key of recurseKeys) {
    const found = findStringValue(record[key], keys, recurseKeys);
    if (found) {
      return found;
    }
  }
  return undefined;
}

export function extractErrorMessage(value: unknown): string | undefined {
  const direct = findStringValue(value, ["message", "error"]);
  if (direct) {
    return direct;
  }
  if (value && typeof value === "object") {
    return extractErrorMessage((value as Record<string, unknown>).error);
  }
  return undefined;
}

export function extractTaskId(value: unknown): string | undefined {
  return findStringValue(value, ["task_id", "taskId", "id"]);
}

export function extractStatus(value: unknown): string {
  return findStringValue(value, ["status", "state"])?.toLowerCase() ?? "pending";
}

export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : { providerResponse: value };
}
