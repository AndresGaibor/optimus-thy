// Los tests lógicos de Node no necesitan los matchers de DOM.
if (typeof document !== 'undefined') {
  await import('@testing-library/jest-dom/vitest');
}
