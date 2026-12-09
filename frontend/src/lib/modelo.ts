/** Versión de modelo con un único prefijo `v`, sin duplicarlo si ya lo trae. */
export function versionMostrada(version: string): string {
  return /^v/i.test(version) ? version : `v${version}`;
}
