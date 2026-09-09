export type FastfetchSnapshot = {
  capturedAt: string;
  host: string;
  cpu: string;
  gpu: string;
  displays: string;
  os: string;
  kernel: string;
  wm: string;
  packages: string;
  theme: string;
};

export type FastfetchRow = {
  key: string;
  value: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function stringField(
  value: Record<string, unknown>,
  key: string,
): string | undefined {
  const field = value[key];
  return typeof field === "string" ? field : undefined;
}

export function parseFastfetchSnapshot(
  value: unknown,
): FastfetchSnapshot | undefined {
  if (!isRecord(value)) return undefined;
  const capturedAt = stringField(value, "capturedAt");
  const host = stringField(value, "host");
  const cpu = stringField(value, "cpu");
  const gpu = stringField(value, "gpu");
  const displays = stringField(value, "displays");
  const os = stringField(value, "os");
  const kernel = stringField(value, "kernel");
  const wm = stringField(value, "wm");
  const packages = stringField(value, "packages");
  const theme = stringField(value, "theme");
  if (
    capturedAt === undefined ||
    host === undefined ||
    cpu === undefined ||
    gpu === undefined ||
    displays === undefined ||
    os === undefined ||
    kernel === undefined ||
    wm === undefined ||
    packages === undefined ||
    theme === undefined
  ) {
    return undefined;
  }
  return {
    capturedAt,
    host,
    cpu,
    gpu,
    displays,
    os,
    kernel,
    wm,
    packages,
    theme,
  };
}

export function fastfetchRows(snapshot: FastfetchSnapshot): FastfetchRow[] {
  const rows: FastfetchRow[] = [
    { key: "Host", value: snapshot.host },
    { key: "CPU", value: snapshot.cpu },
    { key: "GPU", value: snapshot.gpu },
    { key: "Displays", value: snapshot.displays },
    { key: "OS", value: snapshot.os },
    { key: "Kernel", value: snapshot.kernel },
    { key: "WM", value: snapshot.wm },
    { key: "Packages", value: snapshot.packages },
    { key: "Theme", value: snapshot.theme },
  ];
  return rows.filter((row) => row.value.length > 0);
}
