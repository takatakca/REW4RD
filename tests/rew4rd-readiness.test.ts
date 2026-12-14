import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getStore } from '@/lib/core/store';
import { GET } from '@/app/api/rew4rd/readiness/route';

vi.mock('@/lib/core/store', () => ({ getStore: vi.fn() }));

const pgStore = () => ({
  mode: 'postgres' as const,
  getKv: vi.fn().mockResolvedValue(null),
});

function clearReadinessEnv() {
  for (const key of [
    'DATABASE_URL', 'TOKEN_ENCRYPTION_KEY', 'SESSION_SECRET', 'ADMIN_TOKEN',
    'CLOVER_CLIENT_SECRET', 'CLOVER_WEBHOOK_AUTH', 'APP_BASE_URL', 'CLOVER_API_BASE',
  ]) delete process.env[key];
}

beforeEach(() => {
  clearReadinessEnv();
  vi.mocked(getStore).mockReturnValue({
    mode: 'memory',
    getKv: vi.fn().mockResolvedValue(null),
  } as never);
});
afterEach(() => {
  clearReadinessEnv();
  vi.clearAllMocks();
});

describe('REW4RD production readiness', () => {
  it('fails closed when storage is memory or production configuration is missing', async () => {
    const response = await GET();
    const body = await response.json();
    expect(response.status).toBe(503);
    expect(body).toMatchObject({ ok: false, storageMode: 'memory', storage: 'ok' });
    expect(body.missing).toEqual(expect.arrayContaining([
      'DATABASE_URL (PostgreSQL required)',
      'CLOVER_CLIENT_SECRET',
      'CLOVER_WEBHOOK_AUTH',
      'SESSION_SECRET (32+ characters required)',
      'ADMIN_TOKEN (24+ characters required)',
    ]));
    expect(JSON.stringify(body)).not.toContain('TOKEN_ENCRYPTION_KEY=');
  });

  it('reports only missing secret names when PostgreSQL responds but secrets are incomplete', async () => {
    vi.mocked(getStore).mockReturnValue(pgStore() as never);
    process.env.DATABASE_URL = 'postgres://synthetic.invalid/rew4rd';
    process.env.CLOVER_CLIENT_SECRET = 'synthetic-clover-secret';
    process.env.CLOVER_WEBHOOK_AUTH = 'synthetic-webhook-auth';
    process.env.APP_BASE_URL = 'https://rew4rd.example.test';

    const response = await GET();
    const body = await response.json();
    expect(response.status).toBe(503);
    expect(body.storageMode).toBe('postgres');
    expect(body.missing).toEqual(expect.arrayContaining([
      'TOKEN_ENCRYPTION_KEY (valid 32-byte key required)',
      'SESSION_SECRET (32+ characters required)',
      'ADMIN_TOKEN (24+ characters required)',
    ]));
  });

  it('returns ready only with PostgreSQL, valid key lengths, HTTPS and production Clover API', async () => {
    vi.mocked(getStore).mockReturnValue(pgStore() as never);
    process.env.DATABASE_URL = 'postgres://synthetic.invalid/rew4rd';
    process.env.TOKEN_ENCRYPTION_KEY = 'a'.repeat(64);
    process.env.SESSION_SECRET = 's'.repeat(32);
    process.env.ADMIN_TOKEN = 'a'.repeat(24);
    process.env.CLOVER_CLIENT_SECRET = 'synthetic-clover-secret';
    process.env.CLOVER_WEBHOOK_AUTH = 'synthetic-webhook-auth';
    process.env.APP_BASE_URL = 'https://rew4rd.example.test';
    process.env.CLOVER_API_BASE = 'https://api.clover.com';

    const response = await GET();
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body).toMatchObject({ ok: true, app: 'rew4rd', storage: 'ok', storageMode: 'postgres', missing: [] });
  });

  it('rejects an HTTP public origin and the Clover sandbox in production readiness', async () => {
    vi.mocked(getStore).mockReturnValue(pgStore() as never);
    process.env.DATABASE_URL = 'postgres://synthetic.invalid/rew4rd';
    process.env.TOKEN_ENCRYPTION_KEY = 'a'.repeat(64);
    process.env.SESSION_SECRET = 's'.repeat(32);
    process.env.ADMIN_TOKEN = 'a'.repeat(24);
    process.env.CLOVER_CLIENT_SECRET = 'synthetic-clover-secret';
    process.env.CLOVER_WEBHOOK_AUTH = 'synthetic-webhook-auth';
    process.env.APP_BASE_URL = 'http://rew4rd.example.test';
    process.env.CLOVER_API_BASE = 'https://apisandbox.dev.clover.com';

    const response = await GET();
    const body = await response.json();
    expect(response.status).toBe(503);
    expect(body.missing).toEqual(expect.arrayContaining([
      'APP_BASE_URL (HTTPS required)',
      'CLOVER_API_BASE (production API required)',
    ]));
  });
});
