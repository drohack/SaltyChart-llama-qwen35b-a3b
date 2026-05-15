import { test, expect } from '@playwright/test';

test('health endpoint returns ok', async ({ page }) => {
  const res = await page.goto('http://localhost:3000/api/health');
  expect(res?.status()).toBe(200);
  const json = await res?.json();
  expect(json?.ok).toBe(true);
});

test('signup returns 201 with token', async ({ request }) => {
  const res = await request.post('http://localhost:3000/api/auth/signup', {
    data: {
      username: 'e2etestuser',
      email: 'e2e@test.com',
      password: 'SecurePass1',
    },
  });
  expect(res.status()).toBe(201);
  const body = await res.json();
  expect(body.token).toBeDefined();
  expect(body.user.username).toBe('e2etestuser');
});

test('login returns 200 with token', async ({ request }) => {
  const res = await request.post('http://localhost:3000/api/auth/login', {
    data: {
      username: 'e2etestuser',
      password: 'SecurePass1',
    },
  });
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.token).toBeDefined();
  expect(body.user.username).toBe('e2etestuser');
});

test('signup rejects weak password', async ({ request }) => {
  const res = await request.post('http://localhost:3000/api/auth/signup', {
    data: {
      username: 'weakuser',
      email: 'weak@test.com',
      password: 'weak',
    },
  });
  expect(res.status()).toBe(400);
  const body = await res.json();
  expect(body.code).toBe('BAD_REQUEST');
});
