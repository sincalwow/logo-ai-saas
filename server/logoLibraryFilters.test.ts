import { describe, expect, it } from "vitest";
import { filterLibraryLogos, getLibraryStyleOptions } from "../client/src/lib/logoLibraryFilters";

const logos = [
  { brandName: "北屿咖啡", style: "现代极简" },
  { brandName: "北屿咖啡", style: "复古手作" },
  { brandName: "松风茶社", style: "现代极简" },
];

describe("logo library filters", () => {
  it("combines a case-insensitive brand query with a style filter", () => {
    expect(filterLibraryLogos(logos, "北屿", "复古手作")).toEqual([{ brandName: "北屿咖啡", style: "复古手作" }]);
    expect(filterLibraryLogos(logos, "松风", "")).toEqual([{ brandName: "松风茶社", style: "现代极简" }]);
  });

  it("returns sorted unique style options for the active library dataset", () => {
    expect(getLibraryStyleOptions(logos)).toEqual(["复古手作", "现代极简"]);
  });
});
