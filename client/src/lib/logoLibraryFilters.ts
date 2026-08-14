export type LibraryLogo = { brandName: string; style: string };

export function filterLibraryLogos<T extends LibraryLogo>(logos: T[], brandQuery: string, style: string) {
  const normalizedBrandQuery = brandQuery.trim().toLocaleLowerCase();
  return logos.filter(logo => {
    const brandMatches = !normalizedBrandQuery || logo.brandName.toLocaleLowerCase().includes(normalizedBrandQuery);
    const styleMatches = !style || logo.style === style;
    return brandMatches && styleMatches;
  });
}

export function getLibraryStyleOptions(logos: LibraryLogo[]) {
  return Array.from(new Set(logos.map(logo => logo.style))).sort((left, right) => left.localeCompare(right, "zh-CN"));
}
