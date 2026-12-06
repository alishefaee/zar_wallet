// src/test/e2e/appBootstrap.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '@/app/App';
import { db, wipeLocalDatabase } from '../../core/db/database';
import { createAccount } from '../helpers';

describe('E2E: App bootstrap & security wipe', () => {
  it('boots the UI, seeds default data, and restores a clean state after wipe', async () => {
    render(<App />);

    expect(await screen.findByRole('heading', { name: /zar wallet/i })).toBeInTheDocument();
    expect(await db.categories.count()).toBeGreaterThan(0);
    expect(await db.tags.count()).toBeGreaterThan(0);

    // User creates personal data, then triggers "Forgot Security Code -> Wipe"
    await createAccount('Secret Stash', 'CASH', 'USD', '50000');
    expect(await db.accounts.count()).toBe(1);

    await wipeLocalDatabase();

    // User data is gone; default categories and settings are re-seeded
    expect(await db.accounts.count()).toBe(0);
    expect(await db.categories.count()).toBeGreaterThan(0);
    expect((await db.settings.get('base_currency'))?.value).toBe('USD');
  });
});