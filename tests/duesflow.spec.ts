import { expect, test, type Page } from '@playwright/test';

async function setWorkspaceToggles(
  page: Page,
  options: { plan?: 'Starter' | 'Pro'; udyam?: 'Udyam' | 'Unreg.' }
) {
  if (options.plan) {
    const planGroup = page.locator('[aria-label="Subscription tier toggle"]:visible').first();
    const btn = planGroup.getByRole('button', { name: options.plan });
    if ((await btn.getAttribute('aria-pressed')) !== 'true') {
      await btn.click();
      await expect(btn).toHaveAttribute('aria-pressed', 'true');
      await expect(btn).toBeEnabled();
    }
  }
  if (options.udyam) {
    const udyamGroup = page.locator('[aria-label="Udyam registration toggle"]:visible').first();
    const btn = udyamGroup.getByRole('button', { name: options.udyam });
    if ((await btn.getAttribute('aria-pressed')) !== 'true') {
      await btn.click();
      await expect(btn).toHaveAttribute('aria-pressed', 'true');
      await expect(btn).toBeEnabled();
    }
  }
}

test.describe('DuesFlow Full E2E Suite', () => {
  test('1. All routes return 200, render cleanly with zero console/page errors, and fit mobile viewports', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto('/');
    await setWorkspaceToggles(page, { plan: 'Pro', udyam: 'Udyam' });

    const routes = [
      '/',
      '/invoices',
      '/buyers',
      '/cashflow',
      '/udyam',
      '/i/tok-inv-2026-103-narmada',
      '/invoices/20000000-0000-0000-0000-000000000103',
      '/invoices/20000000-0000-0000-0000-000000000103/samadhaan',
    ];

    // Desktop pass
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const route of routes) {
      const response = await page.goto(route, { waitUntil: 'networkidle' });
      expect(response?.status(), `Expected 200 for ${route}`).toBe(200);
      await expect(page.locator('main')).toBeVisible();
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(hasOverflow, `Desktop horizontal overflow on ${route}`).toBe(false);
    }

    // Mobile pass (390px)
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ['/', '/invoices', '/buyers', '/cashflow', '/i/tok-inv-2026-103-narmada']) {
      await page.goto(route, { waitUntil: 'networkidle' });
      await expect(page.locator('main')).toBeVisible();
      const hasMobileOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(hasMobileOverflow, `Mobile horizontal overflow on ${route}`).toBe(false);
    }

    expect(pageErrors, 'Uncaught page errors').toEqual([]);
    expect(consoleErrors, 'Console errors').toEqual([]);
  });

  test('2. Overview dashboard KPIs, motion classes, and Starter/Pro + Udyam gates', async ({
    page,
  }) => {
    await page.goto('/');
    await setWorkspaceToggles(page, { plan: 'Pro', udyam: 'Udyam' });

    await expect(page.getByRole('heading', { name: /Receivables & Cash-Flow Command/i })).toBeVisible();
    await expect(page.locator('.stagger-grid')).toBeVisible();
    await expect(page.locator('.segmented-thumb').first()).toBeVisible();
    await expect(page.locator('.progress-fill').first()).toBeVisible();

    for (const kpi of ['Total Pending', 'Overdue Exposure', 'Collected', '30-Day Runway']) {
      await expect(page.getByText(kpi).first()).toBeVisible();
    }

    // Flip to Starter -> triggering reminder cycle should open UpgradeGate modal
    await setWorkspaceToggles(page, { plan: 'Starter' });
    await page.getByRole('button', { name: /Trigger Scheduled Email Cycle/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();

    // Upgrade directly inside modal & verify Pro active
    await page.getByRole('dialog').getByRole('button', { name: /Activate Pro Demo/i }).click();
    await expect(page.getByRole('dialog')).toBeHidden();

    const proBtn = page
      .locator('[aria-label="Subscription tier toggle"]:visible')
      .first()
      .getByRole('button', { name: 'Pro' });
    await expect(proBtn).toHaveAttribute('aria-pressed', 'true');
  });

  test('3. Buyer Smart Invoice Demo Day Simulator switches pricing live', async ({ page }) => {
    await page.goto('/');
    await setWorkspaceToggles(page, { plan: 'Pro', udyam: 'Udyam' });

    await page.goto('/i/tok-inv-2026-103-narmada');
    await expect(page.getByText('Demo Day Simulator:')).toBeVisible();

    // Day 5 (Early Discount)
    await page.getByRole('button', { name: 'Day 5 (Early · -2%)' }).click();
    await expect(page.getByText(/Early-Pay Discount/i)).toBeVisible();
    await expect(page.locator('.price-pop').first()).toBeVisible();
    const earlyPayable = await page.locator('.price-pop').first().innerText();

    // Day 25 (Standard Net Credit)
    await page.getByRole('button', { name: /Day 25 \(Standard\)/i }).click();
    await expect(page.getByText(/Standard net credit window/i)).toBeVisible();
    const standardPayable = await page.locator('.price-pop').first().innerText();
    expect(standardPayable).not.toEqual(earlyPayable);

    // Day 50 (Overdue Statutory Interest + Section 37(2)(g))
    await page.getByRole('button', { name: /Day 50 \(Overdue\)/i }).click();
    await expect(page.getByText(/MSMED Sec 16 Statutory Interest/i)).toBeVisible();
    await expect(page.getByText(/Section 37\(2\)\(g\) Tax-Disallowance Exposure/i)).toBeVisible();
    const overduePayable = await page.locator('.price-pop').first().innerText();
    expect(overduePayable).not.toEqual(standardPayable);

    // Toggle Unreg. on dashboard -> Buyer Portal reverts to Unregistered (no Sec 37(2)(g) hit)
    await page.goto('/');
    await setWorkspaceToggles(page, { udyam: 'Unreg.' });
    await page.goto('/i/tok-inv-2026-103-narmada');
    await page.getByRole('button', { name: /Day 50 \(Overdue\)/i }).click();
    await expect(page.getByText(/Unregistered/i).first()).toBeVisible();

    // Restore Udyam
    await page.goto('/');
    await setWorkspaceToggles(page, { udyam: 'Udyam' });
  });

  test('4. End-to-End invoice creation, Detail/Samadhaan check, SHA-256 handshake, UPI settlement & cleanup', async ({
    page,
  }) => {
    const uniqueSuffix = Date.now().toString().slice(-6);
    const invoiceNo = `INV-E2E-${uniqueSuffix}`;

    await page.goto('/invoices');
    await setWorkspaceToggles(page, { plan: 'Pro', udyam: 'Udyam' });

    // Check filter tabs
    await page.getByRole('button', { name: 'Overdue', exact: true }).click();
    await page.getByRole('button', { name: 'All', exact: true }).click();

    // Create a fresh E2E test invoice
    await page.getByRole('button', { name: /Add Invoice/i }).click();
    const dialog = page.getByRole('dialog', { name: /Create Smart MSME Invoice/i });
    await expect(dialog).toBeVisible();

    await dialog.locator('#inv-no').fill(invoiceNo);
    await dialog.locator('#inv-amount').fill('10000');
    await dialog.getByRole('button', { name: /Create & Generate Smart Link/i }).click();
    await expect(dialog).toBeHidden();

    // Verify invoice appears in table and open its Detail page
    const invLink = page.getByRole('link', { name: invoiceNo });
    await expect(invLink).toBeVisible();
    await invLink.click();

    await expect(page.getByRole('heading', { name: invoiceNo })).toBeVisible();
    await expect(page.locator('.progress-fill').first()).toBeAttached();

    // Copy Smart Link feedback
    await page.getByRole('button', { name: /Copy Smart Link/i }).click();
    await expect(page.getByText(/Copied Smart Link!/i)).toBeVisible();

    // Verify Samadhaan Legal Packet link works
    const detailUrl = page.url();
    await page.getByRole('link', { name: /Export MSME Samadhaan Legal Packet/i }).click();
    await expect(page).toHaveURL(/\/samadhaan$/);
    await expect(page.getByText(invoiceNo).first()).toBeVisible();
    await expect(page.getByText(/MSME Samadhaan/i).first()).toBeVisible();

    // Return to detail and open Buyer Portal in the same tab via href
    await page.goto(detailUrl);
    const portalHref = await page
      .getByRole('link', { name: /Open Buyer Portal/i })
      .getAttribute('href');
    expect(portalHref).toBeTruthy();
    await page.goto(portalHref!);

    await expect(page.getByRole('heading', { name: invoiceNo })).toBeVisible();

    // Submit empty handshake first -> assert validation toast appears
    await page.getByRole('button', { name: /Seal Delivery Handshake/i }).click();
    await expect(page.locator('.toast-enter').filter({ hasText: /upload/i })).toBeVisible();

    // Attach demo challan + draw signature on canvas + submit
    await page.getByRole('button', { name: /Use Sample Challan \(Demo\)/i }).click();
    await expect(page.getByAltText(/Uploaded delivery challan preview/i)).toBeVisible();

    const canvas = page.getByLabel('Receiver signature drawing area');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + 30, box!.y + 40);
    await page.mouse.down();
    await page.mouse.move(box!.x + 120, box!.y + 80, { steps: 5 });
    await page.mouse.move(box!.x + 200, box!.y + 50, { steps: 5 });
    await page.mouse.up();

    await page.getByRole('button', { name: /Seal Delivery Handshake/i }).click();
    await expect(page.getByText(/Cryptographic Delivery Handshake Verified/i)).toBeVisible();
    await expect(page.getByText(/SHA-256 Tamper-Proof Digest/i)).toBeVisible();

    // Settle via UPI QR modal
    await page.getByRole('button', { name: /Pay Now via UPI/i }).click();
    const upiModal = page.getByRole('dialog');
    await expect(upiModal).toBeVisible();
    await upiModal.getByRole('button', { name: /Confirm Payment/i }).click();
    await expect(upiModal).toBeHidden();
    await expect(page.getByText(/Invoice Settled in Full/i)).toBeVisible();

    // Clean up test invoice from /invoices so Supabase demo dataset stays clean
    await page.goto('/invoices');
    await page.getByRole('button', { name: `Delete ${invoiceNo}` }).click();
    await expect(page.getByRole('link', { name: invoiceNo })).toHaveCount(0);
  });

  test('5. Buyers Reliability Scores & Freemium gate + Cash-Flow Chart & Udyam Checklist', async ({
    page,
  }) => {
    // Buyers
    await page.goto('/buyers');
    await setWorkspaceToggles(page, { plan: 'Starter' });
    await expect(page.getByText(/Reliability Score & Credit Guardrail locked on Starter/i).first()).toBeVisible();

    await setWorkspaceToggles(page, { plan: 'Pro', udyam: 'Udyam' });
    await expect(page.getByText(/Reliable \(80–100\)/i)).toBeVisible();
    await expect(page.locator('.progress-fill').first()).toBeVisible();

    // Toggle + Dispute then Resolve cleanly
    const firstAddDispute = page.getByRole('button', { name: /\+ Dispute/i }).first();
    await firstAddDispute.click();
    const resolveBtn = page.getByRole('button', { name: /^Resolve$/i }).first();
    await expect(resolveBtn).toBeVisible();
    await resolveBtn.click();

    // Cash-Flow Recharts chart & alert banner
    await page.goto('/cashflow');
    await expect(page.getByRole('heading', { name: /Delay-Adjusted Cash-Flow Forecast/i })).toBeVisible();
    await expect(page.locator('svg.recharts-surface').first()).toBeVisible();

    // Udyam 5-step checklist
    await page.goto('/udyam');
    await expect(page.getByRole('heading', { name: /Guided Udyam Registration/i })).toBeVisible();
    const firstCheckbox = page.locator('input[type="checkbox"]').first();
    const initiallyChecked = await firstCheckbox.isChecked();
    await firstCheckbox.click();
    expect(await firstCheckbox.isChecked()).toBe(!initiallyChecked);
    await firstCheckbox.click();
    expect(await firstCheckbox.isChecked()).toBe(initiallyChecked);
  });

  test('6. API routes return expected status codes & contracts', async ({ request }) => {
    const cfRes = await request.get('/api/analytics/cashflow');
    expect(cfRes.status()).toBe(200);
    const cfJson = await cfRes.json();
    expect(cfJson.workspace).toBeTruthy();
    expect(Array.isArray(cfJson.forecast?.series)).toBe(true);

    const handshakeBadRes = await request.post('/api/handshake/verify', {
      data: {},
    });
    expect(handshakeBadRes.status()).toBe(400);

    const parseBadRes = await request.post('/api/ai/parse-invoice');
    expect(parseBadRes.status()).toBe(400);
  });
});
