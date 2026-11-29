const rawBase = import.meta.env.BASE_URL || '/';
const normalizedBase = rawBase === '/' ? '' : rawBase.replace(/\/+$/, '');

/**
 * Prefix internal site paths with the configured Astro base path so routes and
 * public assets resolve identically on root domains (/) and subpaths (/repo).
 */
export function withBase(path: string): string {
  if (!path) return normalizedBase ? `${normalizedBase}/` : '/';
  if (/^(https?:)?\/\/|^mailto:|^tel:|^#|^data:/i.test(path)) {
    return path;
  }
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${cleanPath}` || '/';
}

/**
 * Remove the configured base path prefix from a URL pathname for route matching.
 */
export function stripBase(pathname: string): string {
  if (normalizedBase && pathname.startsWith(normalizedBase)) {
    const rest = pathname.slice(normalizedBase.length);
    return rest || '/';
  }
  return pathname || '/';
}
