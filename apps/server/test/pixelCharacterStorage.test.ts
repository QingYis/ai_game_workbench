import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  createPixelCharacterFolder,
  deletePixelCharacterFolder,
  ensurePixelCharacterFolder,
  getPixelCharactersRoot,
  listPixelCharacterFolders,
  normalizePixelCharacterId,
  removePixelCharacterFilesByStem,
  resetPixelCharacterDirectory,
  resolvePixelCharacterPath,
  toPixelCharacterUrl
} from "../src/pixelCharacterStorage";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function makeStorageDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "ai-game-workbench-pcs-"));
  tempDirs.push(dir);
  return dir;
}

describe("normalizePixelCharacterId", () => {
  it("trims whitespace from the value", () => {
    expect(normalizePixelCharacterId("  hero  ")).toBe("hero");
  });

  it("throws for empty string", () => {
    expect(() => normalizePixelCharacterId("")).toThrow();
  });

  it("throws for whitespace-only string", () => {
    expect(() => normalizePixelCharacterId("   ")).toThrow();
  });

  it("throws for '.' (current directory)", () => {
    expect(() => normalizePixelCharacterId(".")).toThrow();
  });

  it("throws for '..' (parent directory)", () => {
    expect(() => normalizePixelCharacterId("..")).toThrow();
  });

  it("throws for names containing path separators", () => {
    expect(() => normalizePixelCharacterId("a/b")).toThrow();
    expect(() => normalizePixelCharacterId("a\\b")).toThrow();
  });

  it("throws for names containing Windows-illegal characters", () => {
    expect(() => normalizePixelCharacterId("hero<1>")).toThrow();
    expect(() => normalizePixelCharacterId("hero:walk")).toThrow();
    expect(() => normalizePixelCharacterId("hero|walk")).toThrow();
    expect(() => normalizePixelCharacterId("hero?")).toThrow();
    expect(() => normalizePixelCharacterId("hero*")).toThrow();
    expect(() => normalizePixelCharacterId('hero"')).toThrow();
  });

  it("throws for names containing control characters", () => {
    expect(() => normalizePixelCharacterId("hero\x00")).toThrow();
    expect(() => normalizePixelCharacterId("hero\x1f")).toThrow();
  });

  it("accepts valid names with unicode characters", () => {
    expect(normalizePixelCharacterId("角色")).toBe("角色");
    expect(normalizePixelCharacterId("hero-walk_01")).toBe("hero-walk_01");
  });
});

describe("getPixelCharactersRoot", () => {
  it("appends characters_pixel to the storage directory", () => {
    expect(getPixelCharactersRoot("/storage")).toBe(join("/storage", "characters_pixel"));
  });
});

describe("resolvePixelCharacterPath", () => {
  it("resolves a path within the character root", () => {
    const storageDir = makeStorageDir();
    const result = resolvePixelCharacterPath(storageDir, "hero", "sprites", "idle.png");
    const expected = join(storageDir, "characters_pixel", "hero", "sprites", "idle.png");
    expect(result).toBe(expected);
  });

  it("normalizes the character ID before resolving", () => {
    const storageDir = makeStorageDir();
    const result = resolvePixelCharacterPath(storageDir, "  hero  ");
    const expected = join(storageDir, "characters_pixel", "hero");
    expect(result).toBe(expected);
  });

  it("throws for path traversal attempts", () => {
    const storageDir = makeStorageDir();
    expect(() => resolvePixelCharacterPath(storageDir, "hero", "..", "..", "etc")).toThrow("越界");
  });

  it("allows resolving the character root itself (no segments)", () => {
    const storageDir = makeStorageDir();
    const result = resolvePixelCharacterPath(storageDir, "hero");
    expect(result).toBe(join(storageDir, "characters_pixel", "hero"));
  });
});

describe("toPixelCharacterUrl", () => {
  it("produces URL with the character ID and segments", () => {
    expect(toPixelCharacterUrl("hero", "sprites", "idle.png"))
      .toBe("/module02/characters/hero/sprites/idle.png");
  });

  it("encodes special URL characters", () => {
    expect(toPixelCharacterUrl("角色", "image file.png"))
      .toBe("/module02/characters/%E8%A7%92%E8%89%B2/image%20file.png");
  });

  it("trims whitespace from character ID", () => {
    expect(toPixelCharacterUrl("  hero  ", "a.png"))
      .toBe("/module02/characters/hero/a.png");
  });
});

describe("listPixelCharacterFolders", () => {
  it("returns empty array for new storage directory", async () => {
    const storageDir = makeStorageDir();
    const result = await listPixelCharacterFolders(storageDir);
    expect(result).toEqual([]);
  });

  it("returns sorted character folders", async () => {
    const storageDir = makeStorageDir();
    const root = join(storageDir, "characters_pixel");
    mkdirSync(root, { recursive: true });
    mkdirSync(join(root, "beta"));
    mkdirSync(join(root, "alpha"));
    mkdirSync(join(root, "gamma"));

    const result = await listPixelCharacterFolders(storageDir);
    expect(result.map((f) => f.id)).toEqual(["alpha", "beta", "gamma"]);
  });

  it("excludes files from the listing", async () => {
    const storageDir = makeStorageDir();
    const root = join(storageDir, "characters_pixel");
    mkdirSync(root, { recursive: true });
    mkdirSync(join(root, "hero"));
    writeFileSync(join(root, "readme.txt"), "");

    const result = await listPixelCharacterFolders(storageDir);
    expect(result).toEqual([{ id: "hero", name: "hero" }]);
  });
});

describe("createPixelCharacterFolder", () => {
  it("creates a new character folder", async () => {
    const storageDir = makeStorageDir();
    mkdirSync(join(storageDir, "characters_pixel"), { recursive: true });
    const result = await createPixelCharacterFolder(storageDir, "hero");
    expect(result).toEqual({ id: "hero", name: "hero" });
  });

  it("throws if the folder already exists", async () => {
    const storageDir = makeStorageDir();
    const root = join(storageDir, "characters_pixel");
    mkdirSync(join(root, "hero"), { recursive: true });

    await expect(createPixelCharacterFolder(storageDir, "hero")).rejects.toThrow("已存在");
  });

  it("trims whitespace from the name", async () => {
    const storageDir = makeStorageDir();
    mkdirSync(join(storageDir, "characters_pixel"), { recursive: true });
    const result = await createPixelCharacterFolder(storageDir, "  hero  ");
    expect(result.id).toBe("hero");
  });
});

describe("deletePixelCharacterFolder", () => {
  it("removes an existing character folder", async () => {
    const storageDir = makeStorageDir();
    const root = join(storageDir, "characters_pixel");
    mkdirSync(join(root, "hero"), { recursive: true });

    const result = await deletePixelCharacterFolder(storageDir, "hero");
    expect(result).toEqual({ id: "hero", name: "hero" });
  });

  it("throws if the folder does not exist", async () => {
    const storageDir = makeStorageDir();
    mkdirSync(join(storageDir, "characters_pixel"), { recursive: true });

    await expect(deletePixelCharacterFolder(storageDir, "hero")).rejects.toThrow("不存在");
  });
});

describe("ensurePixelCharacterFolder", () => {
  it("returns the path when folder exists", async () => {
    const storageDir = makeStorageDir();
    const root = join(storageDir, "characters_pixel");
    mkdirSync(join(root, "hero"), { recursive: true });

    const result = await ensurePixelCharacterFolder(storageDir, "hero");
    expect(result).toBe(join(root, "hero"));
  });

  it("throws when the folder does not exist", async () => {
    const storageDir = makeStorageDir();
    mkdirSync(join(storageDir, "characters_pixel"), { recursive: true });

    await expect(ensurePixelCharacterFolder(storageDir, "hero")).rejects.toThrow();
  });
});

describe("removePixelCharacterFilesByStem", () => {
  it("removes files matching the given stem", async () => {
    const storageDir = makeStorageDir();
    const root = join(storageDir, "characters_pixel");
    const heroDir = join(root, "hero", "sprites");
    mkdirSync(heroDir, { recursive: true });
    writeFileSync(join(heroDir, "idle.png"), "");
    writeFileSync(join(heroDir, "idle.json"), "");
    writeFileSync(join(heroDir, "walk.png"), "");

    await removePixelCharacterFilesByStem(storageDir, "hero", ["sprites"], "idle");

    const { readdir } = await import("node:fs/promises");
    const remaining = await readdir(heroDir);
    expect(remaining).toEqual(["walk.png"]);
  });

  it("does nothing when no files match", async () => {
    const storageDir = makeStorageDir();
    const root = join(storageDir, "characters_pixel");
    const heroDir = join(root, "hero", "sprites");
    mkdirSync(heroDir, { recursive: true });
    writeFileSync(join(heroDir, "walk.png"), "");

    await removePixelCharacterFilesByStem(storageDir, "hero", ["sprites"], "idle");

    const { readdir } = await import("node:fs/promises");
    const remaining = await readdir(heroDir);
    expect(remaining).toEqual(["walk.png"]);
  });
});

describe("resetPixelCharacterDirectory", () => {
  it("clears and recreates the directory", async () => {
    const storageDir = makeStorageDir();
    const root = join(storageDir, "characters_pixel");
    const heroDir = join(root, "hero", "output");
    mkdirSync(heroDir, { recursive: true });
    writeFileSync(join(heroDir, "old.png"), "");

    const result = await resetPixelCharacterDirectory(storageDir, "hero", "output");
    expect(result).toBe(heroDir);

    const { readdir } = await import("node:fs/promises");
    const entries = await readdir(heroDir);
    expect(entries).toEqual([]);
  });

  it("creates the directory if it does not exist yet", async () => {
    const storageDir = makeStorageDir();
    const root = join(storageDir, "characters_pixel");
    mkdirSync(join(root, "hero"), { recursive: true });

    const result = await resetPixelCharacterDirectory(storageDir, "hero", "new-dir");
    expect(result).toBe(join(root, "hero", "new-dir"));

    const { existsSync } = await import("node:fs");
    expect(existsSync(result)).toBe(true);
  });
});
