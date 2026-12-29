const PALETTE = [
  "#f05a28",
  "#7b3ff2",
  "#2d9cdb",
  "#f2c94c",
  "#27ae60",
  "#eb5757",
];

export function parseTechBreakdown(items) {
  if (!Array.isArray(items)) return [];
  const parsed = items
    .map((item) => {
      const text = String(item || "").trim();
      if (!text) return null;
      const match = text.match(/^(.*?)(\d+(?:\.\d+)?)\s*%$/);
      if (!match) return null;
      const name = match[1].trim();
      const pct = Number(match[2]);
      if (!name || Number.isNaN(pct)) return null;
      return { name, pct };
    })
    .filter(Boolean);

  if (!parsed.length) return [];
  const total = parsed.reduce((sum, item) => sum + item.pct, 0) || 0;
  return parsed.map((item, index) => ({
    name: item.name,
    pct: total ? (item.pct / total) * 100 : item.pct,
    color: PALETTE[index % PALETTE.length],
  }));
}
