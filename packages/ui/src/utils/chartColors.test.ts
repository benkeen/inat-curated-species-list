import { expect, test } from 'vitest';
import { chartColor, chartColorCount } from './chartColors';

test('distinguishes the first 45 chart entries with colors and patterns', () => {
  const styles = Array.from({ length: 45 }, (_, index) => chartColor(index));
  expect(chartColorCount).toBe(20);
  expect(new Set(styles.map(({ color, pattern }) => `${color}:${pattern}`)).size).toBe(45);
  expect(styles.slice(0, 20).every(({ pattern }) => pattern === 0)).toBe(true);
  expect(styles.slice(20, 40).every(({ pattern }) => pattern === 1)).toBe(true);
  expect(styles.slice(40).every(({ pattern }) => pattern === 2)).toBe(true);
});
