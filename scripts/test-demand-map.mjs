import test from "node:test";
import assert from "node:assert/strict";
import {toWorld, fromWorld, approximateCell} from "../demand-map.js";

test("map coordinates round trip at different zoom levels", () => {
  for (const [lat,lng] of [[26.9124,75.7873],[19.076,72.8777],[0,0],[-35,140]]) {
    for (const zoom of [3,8,12,17]) {
      const [x,y] = toWorld(lat,lng,zoom), [a,b] = fromWorld(x,y,zoom);
      assert.ok(Math.abs(a-lat)<1e-7 && Math.abs(b-lng)<1e-7);
    }
  }
});
test("shared pins contain only coarse integer cells", () => {
  assert.deepEqual(approximateCell(26.9124,75.7873),{latCell:2691,lngCell:7579});
  assert.deepEqual(approximateCell(100,200),{latCell:8500,lngCell:18000});
});
