export const API_V1_BASE_PATH = "/api/v1";

export function normalizeApiV1Route(path: string): string {
  const segments = path.split("/").filter(Boolean);

  if (segments[0] === "api" && segments[1] === "v1") {
    segments.splice(0, 2);
  }

  return [API_V1_BASE_PATH, ...segments].join("/");
}
