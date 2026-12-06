// src/App.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '@/app/App';
import { db } from '../core/db/database';

describe('App bootstrap', () => {
  it('seeds initial Dexie data and renders the main shell', async () => {
    render(<App />);

    // Waits for bootstrap() to finish and loading spinner to clear
    expect(await screen.findByRole('heading', { name: /zar wallet/i })).toBeInTheDocument();

    // Verify Dexie seeded the predefined categories and tags
    const categories = await db.categories.toArray();
    const tags = await db.tags.toArray();
    expect(categories.length).toBeGreaterThan(0);
    expect(tags.map((t) => t.name)).toContain('Personal');
  });
});