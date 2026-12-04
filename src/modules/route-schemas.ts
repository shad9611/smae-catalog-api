export const uuidSchema = {
  type: "string",
  format: "uuid",
} as const;

export const paginatedQuerySchema = {
  type: "object",
  properties: {
    page: { type: "integer", minimum: 1, default: 1 },
    pageSize: { type: "integer", minimum: 1, maximum: 100, default: 20 },
  },
  additionalProperties: false,
} as const;

export function getPagination(query: { page?: number; pageSize?: number }) {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;

  return {
    page,
    pageSize,
    offset: (page - 1) * pageSize,
  };
}

export function paginated<T>(
  items: T[],
  page: number,
  pageSize: number,
  totalItems: number,
) {
  return {
    items,
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / pageSize),
    },
  };
}
