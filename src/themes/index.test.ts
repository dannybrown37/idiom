import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PALETTE_IDS, PALETTES } from "./index";

const cssFiles = readdirSync(new URL(".", import.meta.url))
  .filter((f) => f.endsWith(".css"))
  .map((f) => f.replace(/\.css$/, ""));

describe("theme registry", () => {
  it("registers every theme file exactly once", () => {
    expect([...PALETTE_IDS].sort()).toEqual([...cssFiles].sort());
    expect(new Set(PALETTE_IDS).size).toBe(PALETTE_IDS.length);
  });

  it.each(
    PALETTES.flatMap((p) =>
      p.usedBy.map((site) => [p.id, site.name, site.url]),
    ),
  )("%s: %s links to its own https origin", (_id, name, url) => {
    expect(url).toBe(`https://${name}`);
  });
});
