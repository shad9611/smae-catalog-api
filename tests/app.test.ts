import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { afterAll, describe, expect, it } from "vitest";

import { buildApp } from "../src/app.js";

const appPromise = buildApp();

afterAll(async () => {
  const app = await appPromise;
  await app.close();
});

describe("GET /health", () => {
  it("reports that the API is healthy", async () => {
    const app = await appPromise;
    const response = await app.inject({ method: "GET", url: "/health" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
  });
});

describe("OpenAPI documentation", () => {
  it("serves the module contract through Swagger JSON", async () => {
    const app = await appPromise;
    const response = await app.inject({ method: "GET", url: "/docs/json" });
    const specification = response.json();

    expect(response.statusCode).toBe(200);
    expect(specification.openapi).toBe("3.0.3");
    expect(specification.paths["/health"].get["x-implementation-status"]).toBe(
      "implemented",
    );
    const documentedCatalogPaths = [
      "/api/v1/editions",
      "/api/v1/food-groups",
      "/api/v1/food-subgroups",
      "/api/v1/sections",
      "/api/v1/foods",
      "/api/v1/foods/{foodId}/portions",
      "/api/v1/data-definitions",
      "/api/v1/foods/{foodId}/nutritional-data",
      "/api/v1/measurement-units",
      "/api/v1/restaurant-brands",
      "/api/v1/prepared-foods",
      "/api/v1/prepared-foods/{preparedFoodId}/portions",
      "/api/v1/prepared-foods/{preparedFoodId}/equivalents",
    ];
    for (const path of documentedCatalogPaths) {
      expect(specification.paths[path]?.get).toBeDefined();
      expect(specification.paths[path].get["x-implementation-status"]).toBe(
        "implemented",
      );
    }
    expect(specification.paths["/api/v1/imports"]).toBeUndefined();
    expect(specification.paths["/api/v1/foods"].get.parameters).toEqual(
      expect.arrayContaining([
        { $ref: "#/components/parameters/EditionIdQuery" },
        { $ref: "#/components/parameters/Page" },
        { $ref: "#/components/parameters/PageSize" },
      ]),
    );
    expect(specification.components.parameters).toMatchObject({
      EditionIdQuery: { name: "editionId", in: "query", required: true },
      Page: { name: "page", in: "query" },
      PageSize: { name: "pageSize", in: "query" },
    });
  });

  it("documents section group and subgroup as nullable", async () => {
    const contract = await readFile(
      resolve(process.cwd(), "docs/openapi.yaml"),
      "utf8",
    );
    const sectionSchema = contract.split("    Section:\\n")[1]?.split("    Food:\\n")[0];

    expect(sectionSchema).toBeDefined();
    expect(sectionSchema).toContain(
      "required: [id, editionId, code, title, sortOrder, definitions]",
    );
    expect(sectionSchema).toContain(
      "groupId:\\n          type: string\\n          format: uuid\\n          nullable: true",
    );
    expect(sectionSchema).toContain(
      "subgroupId:\\n          type: string\\n          format: uuid\\n          nullable: true",
    );
  });

  it("registers each documented catalog route without exposing imports", async () => {
    const app = await appPromise;
    const registeredRoutes = [
      "/api/v1/editions",
      "/api/v1/food-groups",
      "/api/v1/food-subgroups",
      "/api/v1/sections",
      "/api/v1/foods",
      "/api/v1/foods/:foodId/portions",
      "/api/v1/data-definitions",
      "/api/v1/foods/:foodId/nutritional-data",
      "/api/v1/measurement-units",
      "/api/v1/restaurant-brands",
      "/api/v1/prepared-foods",
      "/api/v1/prepared-foods/:preparedFoodId/portions",
      "/api/v1/prepared-foods/:preparedFoodId/equivalents",
    ];

    for (const url of registeredRoutes) {
      expect(app.hasRoute({ method: "GET", url })).toBe(true);
    }
    expect(app.hasRoute({ method: "GET", url: "/api/v1/imports" })).toBe(false);
    expect(app.hasRoute({ method: "POST", url: "/api/v1/imports" })).toBe(
      false,
    );
  });

  it("validates required and UUID query parameters before querying the database", async () => {
    const app = await appPromise;
    const missingEdition = await app.inject({
      method: "GET",
      url: "/api/v1/foods",
    });
    const invalidEdition = await app.inject({
      method: "GET",
      url: "/api/v1/food-groups?editionId=invalid",
    });

    expect(missingEdition.statusCode).toBe(400);
    expect(invalidEdition.statusCode).toBe(400);
  });
});
