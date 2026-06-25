import { describe, expect, it } from "vitest";
import {
  APIMART_PROVIDER_ID,
  DEFAULT_PROVIDER_MODEL_DEFAULTS,
  DEFAULT_PROVIDER_MODEL_PRESETS,
  DEFAULT_PROVIDER_SETTINGS,
  LOCAL_CODEX_IMAGE_MODEL,
  LOCAL_CODEX_PROVIDER_ID,
  OPENROUTER_COMPATIBLE_PROVIDER_ID,
  OPENROUTER_PROVIDER_ID,
  type ProviderModelPreset,
  type ProviderSettings
} from "../src/providerModels";

describe("provider constants", () => {
  it("exports well-known provider IDs", () => {
    expect(OPENROUTER_PROVIDER_ID).toBe("openrouter");
    expect(OPENROUTER_COMPATIBLE_PROVIDER_ID).toBe("openrouter-compatible");
    expect(APIMART_PROVIDER_ID).toBe("apimart");
    expect(LOCAL_CODEX_PROVIDER_ID).toBe("local-codex");
    expect(LOCAL_CODEX_IMAGE_MODEL).toBe("local/gpt-image-2");
  });
});

describe("DEFAULT_PROVIDER_SETTINGS", () => {
  it("includes openrouter, apimart, and local-codex providers", () => {
    const ids = DEFAULT_PROVIDER_SETTINGS.map((p) => p.id);
    expect(ids).toContain(OPENROUTER_PROVIDER_ID);
    expect(ids).toContain(APIMART_PROVIDER_ID);
    expect(ids).toContain(LOCAL_CODEX_PROVIDER_ID);
  });

  it("all providers are enabled by default", () => {
    for (const provider of DEFAULT_PROVIDER_SETTINGS) {
      expect(provider.enabled).toBe(true);
    }
  });

  it("providers have valid kind values", () => {
    const validKinds = ["openrouter", "openrouter-compatible-chat", "openai-images", "apimart", "local-codex"];
    for (const provider of DEFAULT_PROVIDER_SETTINGS) {
      expect(validKinds).toContain(provider.kind);
    }
  });

  it("openrouter has its base URL set", () => {
    const openrouter = DEFAULT_PROVIDER_SETTINGS.find((p) => p.id === OPENROUTER_PROVIDER_ID);
    expect(openrouter?.baseUrl).toBe("https://openrouter.ai/api/v1");
  });

  it("apimart has its base URL set", () => {
    const apimart = DEFAULT_PROVIDER_SETTINGS.find((p) => p.id === APIMART_PROVIDER_ID);
    expect(apimart?.baseUrl).toBe("https://api.apimart.ai/v1");
  });

  it("local-codex has no base URL", () => {
    const localCodex = DEFAULT_PROVIDER_SETTINGS.find((p) => p.id === LOCAL_CODEX_PROVIDER_ID);
    expect(localCodex?.baseUrl).toBeUndefined();
  });
});

describe("DEFAULT_PROVIDER_MODEL_PRESETS", () => {
  it("contains both image and video models", () => {
    const capabilities = new Set(DEFAULT_PROVIDER_MODEL_PRESETS.map((m) => m.capability));
    expect(capabilities).toContain("image");
    expect(capabilities).toContain("video");
  });

  it("every model references a known provider ID", () => {
    const providerIds = new Set(DEFAULT_PROVIDER_SETTINGS.map((p) => p.id));
    for (const model of DEFAULT_PROVIDER_MODEL_PRESETS) {
      expect(providerIds.has(model.providerId)).toBe(true);
    }
  });

  it("all models are enabled by default", () => {
    for (const model of DEFAULT_PROVIDER_MODEL_PRESETS) {
      expect(model.enabled).toBe(true);
    }
  });

  it("image models have imageSizeOptions and defaultImageSize", () => {
    const imageModels = DEFAULT_PROVIDER_MODEL_PRESETS.filter((m) => m.capability === "image");
    expect(imageModels.length).toBeGreaterThan(0);
    for (const model of imageModels) {
      expect(model.imageSizeOptions).toBeDefined();
      expect(model.imageSizeOptions!.length).toBeGreaterThan(0);
      expect(model.defaultImageSize).toBeGreaterThan(0);
      const validSizes = model.imageSizeOptions!.map((o) => o.size);
      expect(validSizes).toContain(model.defaultImageSize);
    }
  });

  it("video models have durationOptions and resolutionOptions", () => {
    const videoModels = DEFAULT_PROVIDER_MODEL_PRESETS.filter((m) => m.capability === "video");
    expect(videoModels.length).toBeGreaterThan(0);
    for (const model of videoModels) {
      expect(model.durationOptions).toBeDefined();
      expect(model.durationOptions!.length).toBeGreaterThan(0);
      expect(model.defaultDurationSeconds).toBeGreaterThan(0);
      expect(model.durationOptions).toContain(model.defaultDurationSeconds);
      expect(model.resolutionOptions).toBeDefined();
      expect(model.resolutionOptions!.length).toBeGreaterThan(0);
      expect(model.defaultResolution).toBeDefined();
      expect(model.resolutionOptions).toContain(model.defaultResolution);
    }
  });

  it("local-codex image model is present with expected ID", () => {
    const localModel = DEFAULT_PROVIDER_MODEL_PRESETS.find((m) => m.id === LOCAL_CODEX_IMAGE_MODEL);
    expect(localModel).toBeDefined();
    expect(localModel!.providerId).toBe(LOCAL_CODEX_PROVIDER_ID);
    expect(localModel!.capability).toBe("image");
  });

  it("seedance video models have duration ranges starting at reasonable values", () => {
    const seedanceModels = DEFAULT_PROVIDER_MODEL_PRESETS.filter(
      (m) => m.capability === "video" && m.id.includes("seedance")
    );
    expect(seedanceModels.length).toBeGreaterThan(0);
    for (const model of seedanceModels) {
      const durations = model.durationOptions!;
      expect(durations[0]).toBeGreaterThanOrEqual(2);
      expect(durations[durations.length - 1]).toBeLessThanOrEqual(15);
      // Duration range should be contiguous
      for (let i = 1; i < durations.length; i++) {
        expect(durations[i]).toBe(durations[i - 1]! + 1);
      }
    }
  });
});

describe("DEFAULT_PROVIDER_MODEL_DEFAULTS", () => {
  it("references valid model IDs from the preset list", () => {
    const modelIds = new Set(DEFAULT_PROVIDER_MODEL_PRESETS.map((m) => m.id));
    expect(modelIds.has(DEFAULT_PROVIDER_MODEL_DEFAULTS.imageModelId)).toBe(true);
    expect(modelIds.has(DEFAULT_PROVIDER_MODEL_DEFAULTS.videoModelId)).toBe(true);
  });

  it("default image model is an image capability model", () => {
    const model = DEFAULT_PROVIDER_MODEL_PRESETS.find((m) => m.id === DEFAULT_PROVIDER_MODEL_DEFAULTS.imageModelId);
    expect(model?.capability).toBe("image");
  });

  it("default video model is a video capability model", () => {
    const model = DEFAULT_PROVIDER_MODEL_PRESETS.find((m) => m.id === DEFAULT_PROVIDER_MODEL_DEFAULTS.videoModelId);
    expect(model?.capability).toBe("video");
  });
});
