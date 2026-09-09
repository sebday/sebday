export type WallpaperSnapshot = {
  src: string;
  name: string;
  capturedAt: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function stringField(
  value: Record<string, unknown>,
  key: string
): string | undefined {
  const field = value[key];
  return typeof field === "string" && field.length > 0 ? field : undefined;
}

export function parseWallpaperSnapshot(
  value: unknown
): WallpaperSnapshot | undefined {
  if (!isRecord(value)) return undefined;
  const src = stringField(value, "src");
  const name = stringField(value, "name");
  const capturedAt = stringField(value, "capturedAt");
  if (src === undefined || name === undefined || capturedAt === undefined) {
    return undefined;
  }
  return { src, name, capturedAt };
}
