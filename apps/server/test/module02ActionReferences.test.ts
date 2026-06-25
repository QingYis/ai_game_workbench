import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  getModule02ActionReferenceFileName,
  getModule02ActionReferenceUrl,
  isModule02ActionReferenceId,
  readModule02ActionReferenceBuffer,
  resolveModule02ActionReferencePath,
  resolveModule02ActionReferenceOverridePath
} from "../src/module02ActionReferences";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("isModule02ActionReferenceId", () => {
  it("returns true for 'idle'", () => {
    expect(isModule02ActionReferenceId("idle")).toBe(true);
  });

  it("returns true for 'walk'", () => {
    expect(isModule02ActionReferenceId("walk")).toBe(true);
  });

  it("returns false for unknown IDs", () => {
    expect(isModule02ActionReferenceId("run")).toBe(false);
    expect(isModule02ActionReferenceId("")).toBe(false);
    expect(isModule02ActionReferenceId("IDLE")).toBe(false);
  });

  it("returns false for undefined", () => {
    expect(isModule02ActionReferenceId(undefined)).toBe(false);
  });
});

describe("getModule02ActionReferenceFileName", () => {
  it("returns the idle reference filename", () => {
    expect(getModule02ActionReferenceFileName("idle")).toBe("idle-2x2-centered.png");
  });

  it("returns the walk reference filename", () => {
    expect(getModule02ActionReferenceFileName("walk")).toBe("walk-4x10-no-shadow.png");
  });
});

describe("getModule02ActionReferenceUrl", () => {
  it("returns the idle route path", () => {
    expect(getModule02ActionReferenceUrl("idle")).toBe("/module02/action-references/idle-2x2-centered.png");
  });

  it("returns the walk route path", () => {
    expect(getModule02ActionReferenceUrl("walk")).toBe("/module02/action-references/walk-4x10-no-shadow.png");
  });
});

describe("resolveModule02ActionReferenceOverridePath", () => {
  it("resolves the preset path for idle", () => {
    const result = resolveModule02ActionReferenceOverridePath("/presets", "idle");
    expect(result).toBe(join("/presets", "module02", "base-idle", "action-reference.png"));
  });

  it("resolves the preset path for walk", () => {
    const result = resolveModule02ActionReferenceOverridePath("/presets", "walk");
    expect(result).toBe(join("/presets", "module02", "walk", "action-reference.png"));
  });
});

describe("resolveModule02ActionReferencePath", () => {
  it("uses the override path when the filename matches a known action", () => {
    const result = resolveModule02ActionReferencePath("/presets", "idle-2x2-centered.png");
    expect(result).toBe(join("/presets", "module02", "base-idle", "action-reference.png"));
  });

  it("uses the override path for walk filename", () => {
    const result = resolveModule02ActionReferencePath("/presets", "walk-4x10-no-shadow.png");
    expect(result).toBe(join("/presets", "module02", "walk", "action-reference.png"));
  });

  it("falls back to module02 directory for unknown filenames", () => {
    const result = resolveModule02ActionReferencePath("/presets", "unknown.png");
    expect(result).toBe(join("/presets", "module02", "unknown.png"));
  });

  it("strips directory components from the reference image path for safety", () => {
    const result = resolveModule02ActionReferencePath("/presets", "../../etc/passwd");
    expect(result).toBe(join("/presets", "module02", "passwd"));
  });

  it("handles path with directory that contains a known filename", () => {
    const result = resolveModule02ActionReferencePath("/presets", "subdir/idle-2x2-centered.png");
    expect(result).toBe(join("/presets", "module02", "base-idle", "action-reference.png"));
  });
});

describe("readModule02ActionReferenceBuffer", () => {
  it("reads the file content from the resolved path", async () => {
    const presetsDir = mkdtempSync(join(tmpdir(), "ai-game-workbench-presets-"));
    tempDirs.push(presetsDir);

    const targetDir = join(presetsDir, "module02", "base-idle");
    mkdirSync(targetDir, { recursive: true });
    const filePath = join(targetDir, "action-reference.png");
    const content = Buffer.from("fake-png-data");
    writeFileSync(filePath, content);

    const result = await readModule02ActionReferenceBuffer(presetsDir, "idle-2x2-centered.png");
    expect(result).toEqual(content);
  });

  it("reads from fallback path for unknown reference image", async () => {
    const presetsDir = mkdtempSync(join(tmpdir(), "ai-game-workbench-presets-fb-"));
    tempDirs.push(presetsDir);

    const targetDir = join(presetsDir, "module02");
    mkdirSync(targetDir, { recursive: true });
    const filePath = join(targetDir, "custom.png");
    const content = Buffer.from("custom-png-data");
    writeFileSync(filePath, content);

    const result = await readModule02ActionReferenceBuffer(presetsDir, "custom.png");
    expect(result).toEqual(content);
  });

  it("rejects when the file does not exist", async () => {
    const presetsDir = mkdtempSync(join(tmpdir(), "ai-game-workbench-presets-missing-"));
    tempDirs.push(presetsDir);

    await expect(
      readModule02ActionReferenceBuffer(presetsDir, "nonexistent.png")
    ).rejects.toThrow();
  });
});
