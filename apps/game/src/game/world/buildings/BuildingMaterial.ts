const facadePalettes: Record<string, readonly string[]> = {
  residential: ["#d3bd98", "#c8a987", "#dfcfb1", "#bda68c", "#d0c1a3"],
  apartment: ["#cbb99c", "#d8c5a5", "#b9aa96", "#d6c8b6"],
  commercial: ["#dfc89e", "#d7b38f", "#c1c9b0", "#d8c5a9", "#e0d3b8"],
  office: ["#c8c0ae", "#d1c7b6", "#bdb6a5"],
  restaurant: ["#d8b18f", "#d8c295", "#c7a98a"],
  warehouse: ["#9f9e91", "#a9a696", "#90988f"],
  institutional: ["#d8ceb6", "#c8c0aa", "#ddd2bb"],
  public: ["#d5c7aa", "#c8b79e", "#ded6bf"],
};

export function buildingColor(category: string, seed = 0): string {
  const palette = facadePalettes[category] ?? facadePalettes.residential!;
  return palette[seed % palette.length]!;
}
