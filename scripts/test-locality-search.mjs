import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rankLocalities} from "../locality-search.js";
import {approximateCell} from "../demand-map.js";
const rows = JSON.parse(readFileSync(new URL("../localities/m.json", import.meta.url), "utf8"));
test("Mansarovar resolves to Jaipur, including a common spelling variation", () => {
  for (const query of ["Mansarovar", "Mansarover", "Mansarovar, Jaipur"]) {
    const best = rankLocalities(rows, query)[0].row;
    assert.equal(best[0], "Mansarovar"); assert.equal(best[3], "Jaipur");
    assert.deepEqual(approximateCell(best[1], best[2]), {latCell:2686,lngCell:7576});
  }
});
test("unknown areas do not silently select a location", () => {
  assert.equal(rankLocalities(rows, "Mansarovar, NotARealDistrict").length, 0);
});
