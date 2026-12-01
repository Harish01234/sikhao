export function generateSlug(name: string) {
  const base =
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "user";

  const suffix = Date.now().toString(36).slice(-5);
  return `${base}-${suffix}`;
}
