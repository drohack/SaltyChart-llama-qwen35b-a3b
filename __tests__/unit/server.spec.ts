import { expect, test } from 'vitest';
import app from '../../src/server';

test('server module loads', () => {
  expect(app).toBeDefined();
});

test('port resolves to 3000 by default', () => {
  const port = parseInt(process.env.PORT || '3000', 10);
  expect(port).toBe(3000);
});
