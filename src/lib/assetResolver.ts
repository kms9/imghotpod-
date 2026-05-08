const DOCS_IMG_PREFIX = "docs/img/";
const RUNTIME_URL_PATTERN = /^(https?:|blob:|data:)/i;

export function isDocsImagePath(value: string): boolean {
  return value.startsWith(DOCS_IMG_PREFIX) && value.toLowerCase().endsWith(".png");
}

export function resolveImageUrl(relativePath: string): string {
  if (!isDocsImagePath(relativePath)) {
    return relativePath;
  }

  const fileName = relativePath.slice(DOCS_IMG_PREFIX.length);
  return `/assets/docs-img/${encodeURIComponent(fileName)}`;
}

export function isRuntimeImageUrl(value: string): boolean {
  return RUNTIME_URL_PATTERN.test(value);
}
