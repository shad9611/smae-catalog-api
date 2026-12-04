import {
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { catalogEditions } from "./catalog_editions.schema.js";

export const catalogImportBatches = pgTable("catalog_import_batches", {
  id: uuid("id").primaryKey(),
  editionId: uuid("edition_id")
    .notNull()
    .references(() => catalogEditions.id),
  fileName: varchar("file_name", { length: 255 }),
  importType: varchar("import_type", { length: 40 }).notNull(),
  status: varchar("status", { length: 30 }).notNull(),
  rowsTotal: integer("rows_total").notNull().default(0),
  rowsCreated: integer("rows_created").notNull().default(0),
  rowsUpdated: integer("rows_updated").notNull().default(0),
  rowsRejected: integer("rows_rejected").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  errorSummary: text("error_summary"),
});
