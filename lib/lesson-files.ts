export const SCORM_MAX_ZIP_BYTES = 300 * 1024 * 1024;
export const SCORM_MAX_FILES = 5000;
export const SCORM_MAX_UNCOMPRESSED_BYTES = 1024 * 1024 * 1024;
export const SCORM_SIGN_BATCH = 100;

function lessonId(id: string) {
  const clean = id.trim();

  if (!clean || clean.includes("/") || clean.includes("\\") || clean.includes("..")) {
    throw new Error("That lesson id is not allowed.");
  }

  return clean;
}

export function videoKey(id: string) {
  return `videos/${lessonId(id)}/video.mp4`;
}

export function scormFolder(id: string) {
  return `scorm/${lessonId(id)}/`;
}

export function scormPackagePath(path: string) {
  const clean = path.replaceAll("\\", "/").replace(/^\/+/, "");

  if (!clean || clean.endsWith("/")) {
    return null;
  }

  const parts = clean.split("/");

  if (
    parts.some(
      (part) =>
        part === "" ||
        part === "." ||
        part === ".." ||
        part === "__MACOSX" ||
        part.startsWith("."),
    )
  ) {
    return null;
  }

  return clean;
}

export function scormContentType(path: string) {
  const extension = path.split(".").pop()?.toLowerCase();
  const types: Record<string, string> = {
    html: "text/html",
    htm: "text/html",
    js: "text/javascript",
    css: "text/css",
    json: "application/json",
    xml: "application/xml",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    svg: "image/svg+xml",
    mp4: "video/mp4",
    mp3: "audio/mpeg",
    pdf: "application/pdf",
    woff: "font/woff",
    woff2: "font/woff2",
  };

  return types[extension ?? ""] ?? "application/octet-stream";
}

export function scormFileKey(id: string, path: string) {
  const relative = scormPackagePath(path);

  if (!relative) {
    throw new Error("That file path is not allowed.");
  }

  return `${scormFolder(id)}${relative}`;
}
