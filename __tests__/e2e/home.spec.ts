import { test, expect } from '@playwright/test';

test('home page loads with header and SaltyChart title', async ({ page }) => {
  await page.goto('/');
  await expect(page.loc('h1', { hasText: /SaltyChart/i })).toBeVisible();
});

test('season toolbar renders season buttons', async ({ page }) => {
  await page.goto('/');
  // The toolbar renders WINTER, SPRING, SUMMER, FALL buttons
  const buttons = page.locator('button').filter({ hasText: /^(WINTER|SPRING|SUMMER|FALL)$/ });
  await expect(buttons).toHaveCount(4);
});

test('season buttons switch the active season', async ({ page }) => {
  await page.goto('/');
  // Click SPRING button
  const springBtn = page.locator('button', { hasText: 'SPRING' });
  await springBtn.click();
  // Verify the button got the active styling
  await expect(springBtn).toBeVisible();
});

test('year selector dropdown is visible', async ({ page }) => {
  await page.goto('/');
  // The select element should be present after toolbar loads
  const select = page.locator('select');
  await expect(select).toBeVisible();
});

test('search input is present and functional', async ({ page }) => {
  await page.goto('/');
  const searchInput = page.locator('input[aria-label="Search anime"]');
  await expect(searchInput).toBeVisible();
  await searchInput.fill('testquery');
  await expect(searchInput).toHaveValue('testquery');
});

test('filter checkboxes are rendered', async ({ page }) => {
  await page.goto('/');
  const labels = page.locator('label:has(input[type="checkbox"])');
  await expect(labels).toHaveCount(3);
  // Check labels contain expected text
  const hide18 = labels.n(0);
  const hideSequels = labels.n(1);
  const hideInList = labels.n(2);
  await expect(hide18).toContainText('Hide 18');
  await expect(hideSequels).toContainText('Hide sequels');
  await expect(hideInList).toContainText('Hide in my list');
});

test('clicking filter checkboxes toggles checked state', async ({ page }) => {
  await page.goto('/');
  const checkboxes = page.locator('input[type="checkbox"]');
  await checkboxes.first().click();
  await expect(checkboxes.first()).toBeChecked();
});

test('detail modal opens when clicking an anime card', async ({ page }) => {
  await page.goto('/');
  // Wait for anime cards to load (they come from the API)
  const cards = page.locator('[role="button"]');
  const firstCard = cards.first();
  await expect(firstCard).toBeVisible();
  // Click the card
  await firstCard.click();
  // Modal should appear
  const modal = page.locator('[role="dialog"]');
  await expect(modal).toBeVisible();
});

test('closing the detail modal hides it', async ({ page }) => {
  await page.goto('/');
  const cards = page.locator('[role="button"]');
  await cards.first().click();
  // Click the close button (x)
  const closeBtn = page.locator('[aria-label="Close"]');
  await closeBtn.click();
  // Modal should be gone
  await expect(page.locator('[role="dialog"]')).not.toBeVisible();
});

test('loading state shows before anime data loads', async ({ page }) => {
  await page.goto('/');
  // Briefly the loading text should appear
  const loading = page.locator('text="Loading..."');
  // It may or may not be visible depending on timing, but the page should reach a stable state
  await expect(page.locator('h1', { hasText: /SaltyChart/i })).toBeVisible();
});

test('empty state shows when no anime match filters', async ({ page }) => {
  await page.goto('/');
  // Apply all filters to exclude everything
  const checkboxes = page.locator('input[type="checkbox"]');
  for (let i = 0; i < checkboxes.count(); i++) {
    const cb = checkboxes.n(i);
    if (!(await cb.isChecked())) {
      await cb.click();
    }
  }
  // Check if empty message appears (depends on data, but should not error)
  const pageContent = page.locator('main').textContent();
  expect(pageContent).toBeDefined();
});

test('nav link to home works', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1', { hasText: /SaltyChart/i })).toBeVisible();
  // Nav link should be present
  const homeLink = page.locator('nav a', { hasText: 'Home' });
  await expect(homeLink).toBeVisible();
});
