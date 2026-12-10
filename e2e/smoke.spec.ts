import { expect, test } from '@playwright/test';

test.describe('BookLoop E2E smoke test', () => {
  test('loads the public browse feed from client (:5173) backed by test server (:3000)', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: 'BookLoop', level: 1 })
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Available Textbooks', level: 2 })
    ).toBeVisible();
    await expect(
      page.getByText('No textbooks listed yet. Sign in to post the first book!')
    ).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
});
