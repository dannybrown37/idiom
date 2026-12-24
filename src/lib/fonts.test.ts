import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PALETTE_IDS } from "../themes";

const ROOT = join(import.meta.dirname, "..", "..");
const css = readFileSync(join(ROOT, "src/styles/fonts.css"), "utf8");
const families = [
  ...new Set([...css.matchAll(/font-family:\s*"([^"]+)"/g)].map((m) => m[1])),
];

describe("bundled fonts", () => {
  it("declares at least one family", () => {
    expect(families.length).toBeGreaterThan(0);
  });

  // The OFL requires its text to ship alongside the font files.
  it.each(families)("%s ships with its licence", (family: string) => {
    const slug = family.toLowerCase().replaceAll(" ", "-");
    expect(
      existsSync(join(ROOT, "public/fonts/licenses", `${slug}-OFL.txt`)),
    ).toBe(true);
  });
});

describe("the first paint", () => {
  const read = (path: string) => readFileSync(join(ROOT, "src", path), "utf8");
  const fallback = read("styles/font-fallback.css");
  const stack = (from: string, token: string) =>
    from.match(new RegExp(`${token}:\\s*([^;]+);`))?.[1] ?? "";

  it("preloads the body font of the theme a new visitor gets", () => {
    const [family] = stack(
      read(`themes/${PALETTE_IDS[0]}.css`),
      "--font-body",
    ).split(",");
    const file = css
      .split("@font-face")
      .find((face) => face.includes(`font-family: ${family};`))
      ?.match(/url\("([^"]+)"\)/)?.[1];
    expect(file).toBeDefined();
    expect(read("layouts/Layout.astro")).toMatch(
      new RegExp(`rel="preload"\\s+href="${file}"`),
    );
  });

  const uses = PALETTE_IDS.flatMap((id) =>
    ["--font-body", "--font-display"]
      .map((token) => ({
        id,
        token,
        stack: stack(read(`themes/${id}.css`), token),
      }))
      .filter((use) => use.stack.startsWith('"Inter Tight"')),
  );

  it.each(uses)(
    "$id $token: Inter Tight has a stand-in its own size",
    (use) => {
      const rule = [...fallback.matchAll(/([^{}]+)\{([^{}]+)\}/g)].find(
        ([, selector, body]) =>
          selector.includes(`[data-palette="${use.id}"]`) &&
          body.includes(`${use.token}:`),
      );
      expect(stack(rule?.[2] ?? "", use.token)).toBe(
        use.stack.replace(
          '"Inter Tight"',
          '"Inter Tight", "Inter Tight Fallback"',
        ),
      );
    },
  );
});
