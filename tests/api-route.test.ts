import { describe, expect, it } from "vitest";

import { normalizeApiV1Route } from "../src/modules/api-route.js";

describe("normalizeApiV1Route", () => {
  it.each([
    ["editions", "/api/v1/editions"],
    ["/editions", "/api/v1/editions"],
    ["/api/v1/editions", "/api/v1/editions"],
    ["//api//v1//foods/:foodId/portions/", "/api/v1/foods/:foodId/portions"],
    ["", "/api/v1"],
  ])("normalizes %s to %s", (path, expected) => {
    expect(normalizeApiV1Route(path)).toBe(expected);
  });
});
