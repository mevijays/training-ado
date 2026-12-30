import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import App from './App';
import { loadConfig } from './config';

test('shows environment and version', async () => {
  const load = async () => ({ environment: 'staging', version: '42' });
  render(<App load={load} />);
  expect(await screen.findByText('Environment: staging')).toBeTruthy();
  expect(screen.getByText('Version: 42')).toBeTruthy();
});

test('shows an error when config fails', async () => {
  const load = async () => { throw new Error('no config'); };
  render(<App load={load} />);
  expect((await screen.findByRole('alert')).textContent).toContain('no config');
});

test('loadConfig reads /config.json', async () => {
  const fetchFn = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ version: '1' }) });
  expect(await loadConfig(fetchFn)).toEqual({ version: '1' });
});

test('loadConfig fails on an HTTP error', async () => {
  const fetchFn = vi.fn().mockResolvedValue({ ok: false, status: 404 });
  await expect(loadConfig(fetchFn)).rejects.toThrow('404');
});
