export function isAllowedBrowserOrigin(value: string | null): boolean {
  const configured = process.env.AUTH_ALLOWED_ORIGINS;
  if (!configured || !value) return false;

  let origin: string;
  try {
    const url = new URL(value);
    if (url.origin !== value || url.username || url.password) return false;
    origin = url.origin;
  } catch {
    return false;
  }

  return configured.split(",").some((entry) => {
    try {
      const candidate = entry.trim();
      const url = new URL(candidate);
      return url.origin === candidate &&
        !url.username &&
        !url.password &&
        url.origin === origin;
    } catch {
      return false;
    }
  });
}
