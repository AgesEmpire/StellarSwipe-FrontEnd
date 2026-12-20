import { test, expect, Page } from '@playwright/test';

/**
 * End-to-end coverage for the core swap user flow:
 * connect wallet -> select tokens -> enter amount -> confirm swap -> success state.
 *
 * Runs against a mocked contract environment so the suite is deterministic and
 * has no dependency on a live testnet or real wallet extension.
 */

const MOCK_WALLET_ADDRESS = '0x1234567890abcdef1234567890abcdef12345678';

async function mockWalletAndContracts(page: Page) {
  // Inject a minimal EIP-1193 provider so the app can "connect" without a real wallet.
  await page.addInitScript((address: string) => {
    const listeners: Record<string, Array<(...args: unknown[]) => void>> = {};
    const provider = {
      isMetaMask: true,
      async request({ method }: { method: string }) {
        switch (method) {
          case 'eth_requestAccounts':
          case 'eth_accounts':
            return [address];
          case 'eth_chainId':
            return '0x1';
          case 'net_version':
            return '1';
          case 'eth_blockNumber':
            return '0x1';
          default:
            return null;
        }
      },
      on(event: string, handler: (...args: unknown[]) => void) {
        (listeners[event] ||= []).push(handler);
      },
      removeListener(event: string, handler: (...args: unknown[]) => void) {
        listeners[event] = (listeners[event] || []).filter((h) => h !== handler);
      },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).ethereum = provider;
  }, MOCK_WALLET_ADDRESS);

  // Stub any RPC / quote / swap endpoints so no real network calls are made.
  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    if (url.includes('quote')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          amountIn: '1000000000000000000',
          amountOut: '2500000000',
          priceImpact: '0.12',
          route: ['WETH', 'USDC'],
        }),
      });
      return;
    }
    if (url.includes('swap')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          txHash: '0x' + 'ab'.repeat(32),
          status: 'success',
        }),
      });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
}

test.describe('Core swap user flow', () => {
  test.beforeEach(async ({ page }) => {
    await mockWalletAndContracts(page);
    await page.goto('/');
  });

  test('completes a full swap from wallet connect to success modal', async ({ page }) => {
    // 1. Connect wallet
    const connectButton = page.getByRole('button', { name: /connect wallet/i });
    await expect(connectButton).toBeVisible();
    await connectButton.click();

    // Wallet address / connected state should be reflected in the UI.
    await expect(page.getByText(/0x1234\.\.\.5678/i)).toBeVisible();

    // 2. Select tokens
    const tokenSelectors = page.getByRole('button', { name: /select token|token/i });
    await expect(tokenSelectors.first()).toBeVisible();
    await tokenSelectors.first().click();
    await page.getByRole('option', { name: /weth/i }).click();

    await tokenSelectors.nth(1).click();
    await page.getByRole('option', { name: /usdc/i }).click();

    // 3. Enter amount
    const amountInput = page.getByRole('textbox', { name: /amount|enter amount/i });
    await expect(amountInput).toBeVisible();
    await amountInput.fill('1');

    // Quote should resolve from the mocked endpoint.
    await expect(page.getByText(/2500/i)).toBeVisible();

    // 4. Confirm swap
    const swapButton = page.getByRole('button', { name: /swap|confirm swap/i });
    await expect(swapButton).toBeEnabled();
    await swapButton.click();

    // 5. Verify success state / success modal
    const successModal = page.getByRole('dialog').filter({ hasText: /success|swap complete|transaction submitted/i });
    await expect(successModal).toBeVisible();
    await expect(successModal.getByText(/0xabab/i)).toBeVisible();
  });

  test('disables swap when no amount is entered', async ({ page }) => {
    await page.getByRole('button', { name: /connect wallet/i }).click();
    await expect(page.getByText(/0x1234\.\.\.5678/i)).toBeVisible();

    const swapButton = page.getByRole('button', { name: /swap|confirm swap/i });
    await expect(swapButton).toBeDisabled();
  });
});
