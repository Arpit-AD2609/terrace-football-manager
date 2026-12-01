import { afterEach, describe, expect, it, vi } from "vitest";

// Each test re-imports the module so its cached manifest starts empty.
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const club = { id: "tm-11", name: "Arsenal", shortName: "Arsenal" };
const player = { id: "tm-433177", name: "Bukayo Saka" };

describe("private assets", () => {
  it("falls back (null) when there is no private folder", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Not found", { status: 404 })),
    );
    const assets = await import("./privateAssets.ts");
    await assets.loadPrivateAssets();
    expect(assets.crestUrl(club)).toBeNull();
    expect(assets.photoUrl(player)).toBeNull();
  });

  it("finds images by name slug or id once the manifest loads", async () => {
    const manifest = {
      version: 1,
      crests: { arsenal: "crests/Arsenal.png" },
      players: { "tm-433177": "players/saka.jpg" },
      stadiums: {},
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(manifest), { status: 200 })),
    );
    const assets = await import("./privateAssets.ts");
    const before = assets.assetsVersion();
    await assets.loadPrivateAssets();
    expect(assets.assetsVersion()).toBe(before + 1);
    expect(assets.crestUrl(club)).toBe("/private/crests/Arsenal.png");
    expect(assets.photoUrl(player)).toBe("/private/players/saka.jpg");
    expect(assets.stadiumUrl(club)).toBeNull();
  });

  it("survives a network error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new Error("offline"))),
    );
    const assets = await import("./privateAssets.ts");
    await expect(assets.loadPrivateAssets()).resolves.toBeUndefined();
    expect(assets.crestUrl(club)).toBeNull();
  });
});
