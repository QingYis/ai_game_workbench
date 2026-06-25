import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { isLocalCodexImageModel, resolveCodexCommand } from "../src/providers/localCodex";

const originalLocalAppData = process.env.LOCALAPPDATA;
const originalLocalCodexBin = process.env.LOCAL_CODEX_BIN;
const originalCodexHome = process.env.CODEX_HOME;
const originalUserProfile = process.env.USERPROFILE;
const tempDirs: string[] = [];

afterEach(() => {
  process.env.LOCALAPPDATA = originalLocalAppData;
  if (originalLocalCodexBin === undefined) {
    delete process.env.LOCAL_CODEX_BIN;
  } else {
    process.env.LOCAL_CODEX_BIN = originalLocalCodexBin;
  }
  if (originalCodexHome === undefined) {
    delete process.env.CODEX_HOME;
  } else {
    process.env.CODEX_HOME = originalCodexHome;
  }
  if (originalUserProfile === undefined) {
    delete process.env.USERPROFILE;
  } else {
    process.env.USERPROFILE = originalUserProfile;
  }
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("isLocalCodexImageModel", () => {
  it("returns true for the local codex image model ID", () => {
    expect(isLocalCodexImageModel("local/gpt-image-2")).toBe(true);
  });

  it("returns false for other model IDs", () => {
    expect(isLocalCodexImageModel("openrouter/gpt-image-2")).toBe(false);
    expect(isLocalCodexImageModel("apimart/gpt-image-2")).toBe(false);
    expect(isLocalCodexImageModel("")).toBe(false);
    expect(isLocalCodexImageModel("local/gpt-image-3")).toBe(false);
  });
});

describe("resolveCodexCommand", () => {
  it("resolves the Codex Desktop executable before falling back to PATH", () => {
    const localAppData = mkdtempSync(join(tmpdir(), "ai-game-workbench-codex-bin-"));
    tempDirs.push(localAppData);
    delete process.env.LOCAL_CODEX_BIN;
    process.env.LOCALAPPDATA = localAppData;
    const codexBinDir = join(localAppData, "OpenAI", "Codex", "bin", "desktop-build");
    mkdirSync(codexBinDir, { recursive: true });
    const codexExe = join(codexBinDir, "codex.exe");
    writeFileSync(codexExe, "");

    expect(resolveCodexCommand()).toEqual({
      command: codexExe,
      argsPrefix: [],
      label: codexExe
    });
  });

  it("uses LOCAL_CODEX_BIN env var when set to an executable path", () => {
    process.env.LOCAL_CODEX_BIN = "/opt/codex/bin/codex";
    const result = resolveCodexCommand();
    expect(result).toEqual({
      command: "/opt/codex/bin/codex",
      argsPrefix: [],
      label: "/opt/codex/bin/codex"
    });
  });

  it("uses LOCAL_CODEX_BIN as a node script when ending in .js", () => {
    process.env.LOCAL_CODEX_BIN = "/opt/codex/index.js";
    const result = resolveCodexCommand();
    expect(result).toEqual({
      command: process.execPath,
      argsPrefix: ["/opt/codex/index.js"],
      label: "/opt/codex/index.js"
    });
  });

  it("falls back to codex in PATH when no configured or desktop binary found", () => {
    delete process.env.LOCAL_CODEX_BIN;
    delete process.env.LOCALAPPDATA;
    const result = resolveCodexCommand();
    expect(result).toEqual({
      command: "codex",
      argsPrefix: [],
      label: "codex"
    });
  });

  it("falls back to codex in PATH when LOCALAPPDATA is set but has no codex binary", () => {
    const localAppData = mkdtempSync(join(tmpdir(), "ai-game-workbench-empty-appdata-"));
    tempDirs.push(localAppData);
    delete process.env.LOCAL_CODEX_BIN;
    process.env.LOCALAPPDATA = localAppData;
    const result = resolveCodexCommand();
    expect(result).toEqual({
      command: "codex",
      argsPrefix: [],
      label: "codex"
    });
  });

  it("resolves the cached npx codex JS before falling back to PATH", () => {
    const localAppData = mkdtempSync(join(tmpdir(), "ai-game-workbench-npx-"));
    tempDirs.push(localAppData);
    delete process.env.LOCAL_CODEX_BIN;
    process.env.LOCALAPPDATA = localAppData;
    const npxDir = join(localAppData, "npm-cache", "_npx", "abc123", "node_modules", "@openai", "codex", "bin");
    mkdirSync(npxDir, { recursive: true });
    const codexJs = join(npxDir, "codex.js");
    writeFileSync(codexJs, "");

    const result = resolveCodexCommand();
    expect(result).toEqual({
      command: process.execPath,
      argsPrefix: [codexJs],
      label: codexJs
    });
  });

  it("prefers the direct codex.exe over versioned subdirectories when both exist", () => {
    const localAppData = mkdtempSync(join(tmpdir(), "ai-game-workbench-codex-direct-"));
    tempDirs.push(localAppData);
    delete process.env.LOCAL_CODEX_BIN;
    process.env.LOCALAPPDATA = localAppData;

    const binRoot = join(localAppData, "OpenAI", "Codex", "bin");
    mkdirSync(binRoot, { recursive: true });
    const directExe = join(binRoot, "codex.exe");
    writeFileSync(directExe, "");
    const futureTime = Date.now() / 1000 + 1000;
    utimesSync(directExe, futureTime, futureTime);

    const subDir = join(binRoot, "v1.0.0");
    mkdirSync(subDir, { recursive: true });
    const subdirExe = join(subDir, "codex.exe");
    writeFileSync(subdirExe, "");

    const result = resolveCodexCommand();
    // Should pick the one with the latest mtime
    expect(result.command).toBe(directExe);
    expect(result.argsPrefix).toEqual([]);
  });

  it("ignores empty LOCAL_CODEX_BIN whitespace", () => {
    process.env.LOCAL_CODEX_BIN = "   ";
    delete process.env.LOCALAPPDATA;
    const result = resolveCodexCommand();
    expect(result).toEqual({
      command: "codex",
      argsPrefix: [],
      label: "codex"
    });
  });
});
