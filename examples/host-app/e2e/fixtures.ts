/**
 * What every test here holds every page it opens to: no console error, no uncaught error, no violation of the
 * Content Security Policy and no failed or refused request. A lazy chunk of Astrolabe that is missing, or a style the
 * policy blocks, fails the test that met it.
 */
import { test as base, expect, type Page } from '@playwright/test';

export const test = base.extend<{ page: Page }>({
  page: async ({ page }, use) => {
    const problems: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`console: ${message.text()}`);
    });
    page.on('pageerror', (error) => problems.push(`uncaught: ${error.message}`));
    page.on('response', (response) => {
      if (response.status() >= 400) problems.push(`${response.status()}: ${response.url()}`);
    });
    page.on('requestfailed', (request) => {
      // A request the page itself gave up, as it navigated away, is no failure.
      const reason = request.failure()?.errorText ?? '';
      if (reason !== 'net::ERR_ABORTED') problems.push(`failed: ${request.url()} (${reason})`);
    });
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (event) =>
        console.error(`CSP ${event.effectiveDirective}: ${event.blockedURI || 'inline'}`),
      );
    });
    await use(page);
    expect(problems, 'console errors, CSP violations and failed requests').toEqual([]);
  },
});

export { expect };
