/** sRGB channels, 0-1, clamped into gamut. */
export type Rgb = [number, number, number];

const clamp = (n: number) => Math.min(1, Math.max(0, n));

const fromLinear = (c: number) =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;

const toLinear = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;

type Oklab = [number, number, number];

function oklabToRgb([l, a, b]: Oklab): Rgb {
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ].map((channel) => clamp(fromLinear(channel))) as Rgb;
}

function rgbToOklab(rgb: Rgb): Oklab {
  const [r, g, b] = rgb.map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function oklchToRgb(l: number, c: number, hDeg: number): Rgb {
  const h = (hDeg * Math.PI) / 180;
  return oklabToRgb([l, c * Math.cos(h), c * Math.sin(h)]);
}

/** Reads the literal colour forms the theme files use: hex, rgb(), oklch(). */
export function parseColour(input: string): Rgb {
  const value = input.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(value);
  if (hex) {
    const digits =
      hex[1].length === 3
        ? [...hex[1]].map((d) => d + d)
        : (hex[1].slice(0, 6).match(/../g) ?? []);
    return digits.map((d) => Number.parseInt(d, 16) / 255) as Rgb;
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(value);
  if (rgb) return [rgb[1], rgb[2], rgb[3]].map((n) => Number(n) / 255) as Rgb;
  const oklch = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/.exec(value);
  if (oklch) {
    const lightness = Number(oklch[1]) / (oklch[2] ? 100 : 1);
    return oklchToRgb(lightness, Number(oklch[3]), Number(oklch[4]));
  }
  throw new Error(`Unsupported colour: ${input}`);
}

/** parseColour plus what element CSS uses: var(--token) and
 * color-mix(in oklab, var(--a) [x%], var(--b) [y%]). */
export function resolveColour(
  value: string,
  tokens: Record<string, string>,
): Rgb {
  const token = /^var\((--[\w-]+)\)$/.exec(value);
  if (token) return resolveColour(tokens[token[1]], tokens);
  const mix =
    /^color-mix\(\s*in oklab,\s*(var\(--[\w-]+\))(?:\s+(\d+)%)?,\s*(var\(--[\w-]+\))(?:\s+(\d+)%)?\s*\)$/.exec(
      value,
    );
  if (!mix) return parseColour(value);
  const [, first, firstShare, second, secondShare] = mix;
  const share = Number(firstShare ?? 100 - Number(secondShare ?? 50)) / 100;
  const a = rgbToOklab(resolveColour(first, tokens));
  const b = rgbToOklab(resolveColour(second, tokens));
  return oklabToRgb(
    a.map((channel, i) => channel * share + b[i] * (1 - share)) as Oklab,
  );
}

export function toHex(rgb: Rgb): string {
  return `#${rgb
    .map((c) =>
      Math.round(c * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

const luminance = ([r, g, b]: Rgb) =>
  0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

/** WCAG 2 contrast ratio, 1 to 21. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
