import { expect, test } from '@playwright/test';
import { resetE2eDb } from './helpers/db';

test.describe('BookLoop E2E main user flow', () => {
  test.beforeEach(async () => {
    await resetE2eDb();
  });

  test('registers a student, creates a listing, verifies it in the feed, and deletes it', async ({
    page,
  }) => {
    const title = 'Minna no Nihongo I (2nd Edition)';

    // 1. Open the app
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'BookLoop', level: 1 })
    ).toBeVisible();

    // 2. Register a new student account
    await page.getByRole('button', { name: 'Register' }).click();
    await expect(
      page.getByRole('heading', { name: 'Create your BookLoop account' })
    ).toBeVisible();

    await page.getByLabel(/Display Name/i).fill('Linh Nguyen');
    await page.getByLabel(/Email/i).fill('linh.e2e@example.com');
    await page.getByLabel(/Password/i).fill('password123');
    await page.getByRole('button', { name: 'Create Account' }).click();

    await expect(page.getByText('Linh Nguyen')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Post a Textbook' })
    ).toBeVisible();

    // 3. Create a textbook listing
    await page.getByLabel(/^Book Title/i).fill(title);
    await page.getByLabel(/^Course Code/i).fill('jpd-113');
    await expect(page.getByText('Preview: JPD113')).toBeVisible();
    await page.getByLabel(/^Price/i).fill('75000');
    await page.getByLabel(/^Condition \*/i).selectOption('GOOD');
    await page.getByLabel(/^Book Type \*/i).selectOption('ORIGINAL');
    await page.getByLabel(/^Seller Contact/i).fill('Zalo: 0905123456');
    await page
      .getByLabel(/^Notes & Campus Meetup Spot/i)
      .fill('Meet at FPTU Da Nang library');

    await page.getByRole('button', { name: 'Create Listing' }).click();

    // 4. Verify the listing appears in the feed
    const card = page.getByRole('article').filter({ hasText: title });
    await expect(card).toBeVisible();
    await expect(
      card.getByRole('heading', { name: title })
    ).toBeVisible();
    await expect(card.getByText('JPD113')).toBeVisible();
    await expect(card.getByText('Zalo: 0905123456')).toBeVisible();
    await expect(card.getByText('Meet at FPTU Da Nang library')).toBeVisible();
    await expect(page.getByText('1 available')).toBeVisible();

    // 5. Delete the listing and confirm it disappears
    page.once('dialog', async (dialog) => {
      expect(dialog.type()).toBe('confirm');
      expect(dialog.message()).toContain(title);
      await dialog.accept();
    });

    await card.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByRole('heading', { name: title })).toHaveCount(0);
    await expect(page.getByText('0 available')).toBeVisible();
    await expect(
      page.getByText(
        'No textbooks listed yet. Use the form to post the first book!'
      )
    ).toBeVisible();
  });
});
