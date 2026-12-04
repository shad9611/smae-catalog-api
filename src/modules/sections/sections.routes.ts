import { and, asc, eq, inArray } from "drizzle-orm";
import type { FastifyInstance } from "fastify";

import { db } from "../../infrastructure/database/connection.js";
import { catalogEditions } from "../../infrastructure/database/schema/catalog_editions.schema.js";
import { catalogSections } from "../../infrastructure/database/schema/catalog_sections.schema.js";
import { dataDefinitions } from "../../infrastructure/database/schema/data_definitions.schema.js";
import { sectionDataDefinitions } from "../../infrastructure/database/schema/section_data_definitions.schema.js";
import { normalizeApiV1Route } from "../api-route.js";
import { uuidSchema } from "../route-schemas.js";

type SectionQuery = {
  editionId: string;
  groupId?: string;
  subgroupId?: string;
};

export function registerSectionRoutes(app: FastifyInstance): void {
  app.get<{ Querystring: SectionQuery }>(
    normalizeApiV1Route("sections"),
    {
      schema: {
        tags: ["Sections"],
        summary: "List sections and their column definitions",
        querystring: {
          type: "object",
          required: ["editionId"],
          properties: {
            editionId: uuidSchema,
            groupId: uuidSchema,
            subgroupId: uuidSchema,
          },
          additionalProperties: false,
        },
      },
    },
    async (request) => {
      const conditions = [
        eq(catalogSections.editionId, request.query.editionId),
        eq(catalogEditions.status, "published"),
      ];
      if (request.query.groupId) {
        conditions.push(eq(catalogSections.groupId, request.query.groupId));
      }
      if (request.query.subgroupId) {
        conditions.push(
          eq(catalogSections.subgroupId, request.query.subgroupId),
        );
      }

      const sections = await db
        .select({ section: catalogSections })
        .from(catalogSections)
        .innerJoin(
          catalogEditions,
          eq(catalogSections.editionId, catalogEditions.id),
        )
        .where(and(...conditions))
        .orderBy(asc(catalogSections.sortOrder), asc(catalogSections.code));

      if (sections.length === 0) return [];

      const definitions = await db
        .select({
          sectionId: sectionDataDefinitions.sectionId,
          id: dataDefinitions.id,
          code: dataDefinitions.code,
          name: dataDefinitions.name,
          unitLabel: dataDefinitions.unitLabel,
          valueType: dataDefinitions.valueType,
          isRequiredColumn: sectionDataDefinitions.isRequiredColumn,
          sortOrder: sectionDataDefinitions.sortOrder,
          printedLabel: sectionDataDefinitions.printedLabel,
        })
        .from(sectionDataDefinitions)
        .innerJoin(
          dataDefinitions,
          eq(sectionDataDefinitions.definitionId, dataDefinitions.id),
        )
        .where(
          and(
            inArray(
              sectionDataDefinitions.sectionId,
              sections.map(({ section }) => section.id),
            ),
            eq(dataDefinitions.editionId, request.query.editionId),
          ),
        )
        .orderBy(
          asc(sectionDataDefinitions.sortOrder),
          asc(dataDefinitions.name),
        );

      const definitionsBySection = new Map<string, typeof definitions>();
      for (const definition of definitions) {
        const sectionDefinitions =
          definitionsBySection.get(definition.sectionId) ?? [];
        sectionDefinitions.push(definition);
        definitionsBySection.set(definition.sectionId, sectionDefinitions);
      }

      return sections.map(({ section }) => ({
        ...section,
        definitions: (definitionsBySection.get(section.id) ?? []).map(
          ({ sectionId: _sectionId, ...definition }) => definition,
        ),
      }));
    },
  );
}
