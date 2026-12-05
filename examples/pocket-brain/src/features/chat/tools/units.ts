/**
 * Unit conversion for the `convert_units` tool. Each dimension maps a unit to its size in a
 * base unit; temperature is handled separately because it is not a pure ratio.
 */

const DIMENSIONS: Record<string, Record<string, number>> = {
  length: {
    mm: 0.001,
    cm: 0.01,
    m: 1,
    km: 1000,
    in: 0.0254,
    ft: 0.3048,
    yd: 0.9144,
    mi: 1609.344,
    nmi: 1852,
  },
  mass: { mg: 1e-6, g: 0.001, kg: 1, t: 1000, oz: 0.028349523125, lb: 0.45359237, st: 6.35029318 },
  volume: {
    ml: 0.001,
    l: 1,
    tsp: 0.00492892159375,
    tbsp: 0.01478676478125,
    floz: 0.0295735295625,
    cup: 0.2365882365,
    pt: 0.473176473,
    qt: 0.946352946,
    gal: 3.785411784,
  },
  speed: { "m/s": 1, "km/h": 1 / 3.6, mph: 0.44704, kn: 1852 / 3600 },
  time: { ms: 0.001, s: 1, min: 60, h: 3600, d: 86400, wk: 604800 },
  data: { b: 1, kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12, kib: 1024, mib: 1024 ** 2, gib: 1024 ** 3 },
  area: { m2: 1, km2: 1e6, ft2: 0.09290304, acre: 4046.8564224, ha: 10000 },
};

const ALIASES: Record<string, string> = {
  millimeter: "mm",
  millimetre: "mm",
  centimeter: "cm",
  centimetre: "cm",
  meter: "m",
  metre: "m",
  kilometer: "km",
  kilometre: "km",
  inch: "in",
  inches: "in",
  foot: "ft",
  feet: "ft",
  yard: "yd",
  mile: "mi",
  "nautical mile": "nmi",
  milligram: "mg",
  gram: "g",
  kilogram: "kg",
  kilo: "kg",
  tonne: "t",
  ton: "t",
  ounce: "oz",
  pound: "lb",
  lbs: "lb",
  stone: "st",
  milliliter: "ml",
  millilitre: "ml",
  liter: "l",
  litre: "l",
  teaspoon: "tsp",
  tablespoon: "tbsp",
  "fluid ounce": "floz",
  "fl oz": "floz",
  pint: "pt",
  quart: "qt",
  gallon: "gal",
  kph: "km/h",
  kmh: "km/h",
  "kilometers per hour": "km/h",
  "miles per hour": "mph",
  knot: "kn",
  "meters per second": "m/s",
  mps: "m/s",
  millisecond: "ms",
  sec: "s",
  second: "s",
  minute: "min",
  hr: "h",
  hour: "h",
  day: "d",
  week: "wk",
  byte: "b",
  kilobyte: "kb",
  megabyte: "mb",
  gigabyte: "gb",
  terabyte: "tb",
  "square meter": "m2",
  sqm: "m2",
  "square kilometer": "km2",
  "square foot": "ft2",
  sqft: "ft2",
  hectare: "ha",
  celsius: "c",
  centigrade: "c",
  fahrenheit: "f",
  kelvin: "k",
  "°c": "c",
  "°f": "f",
};

function normalizeUnit(unit: string): string {
  const raw = unit.trim().toLowerCase().replace(/\.$/, "").replace(/²/g, "2");
  const known = (u: string) =>
    ["c", "f", "k"].includes(u) || Object.values(DIMENSIONS).some((units) => u in units);
  if (raw in ALIASES) return ALIASES[raw]!;
  if (known(raw)) return raw;
  // Plurals: "miles", "kilograms"
  const singular = raw.replace(/e?s$/, "");
  if (singular in ALIASES) return ALIASES[singular]!;
  const withoutS = raw.replace(/s$/, "");
  if (withoutS in ALIASES) return ALIASES[withoutS]!;
  if (known(withoutS)) return withoutS;
  return raw;
}

const TEMPERATURE = new Set(["c", "f", "k"]);

function toKelvin(value: number, unit: string): number {
  if (unit === "c") return value + 273.15;
  if (unit === "f") return ((value - 32) * 5) / 9 + 273.15;
  return value;
}

function fromKelvin(kelvin: number, unit: string): number {
  if (unit === "c") return kelvin - 273.15;
  if (unit === "f") return ((kelvin - 273.15) * 9) / 5 + 32;
  return kelvin;
}

export function convertUnits(value: number, from: string, to: string): number {
  if (!Number.isFinite(value)) throw new Error("The value is not a number");
  const a = normalizeUnit(from);
  const b = normalizeUnit(to);

  if (TEMPERATURE.has(a) && TEMPERATURE.has(b)) {
    return parseFloat(fromKelvin(toKelvin(value, a), b).toPrecision(10));
  }

  for (const units of Object.values(DIMENSIONS)) {
    const fromSize = units[a];
    const toSize = units[b];
    if (fromSize !== undefined && toSize !== undefined) {
      return parseFloat(((value * fromSize) / toSize).toPrecision(10));
    }
  }

  const supported = Object.values(DIMENSIONS)
    .map((units) => Object.keys(units).join(" "))
    .join(" | ");
  throw new Error(
    `Cannot convert "${from}" to "${to}". Units must measure the same thing. Supported: ${supported} | C F K`,
  );
}
