import { APP } from '@/lib/app';
import { cloverConfig, cloverMissing } from '@/lib/clover/config';
import { canStoreSecrets } from '@/lib/core/crypto';
import { fail, ok } from '@/lib/core/http';
import { getStore } from '@/lib/core/store';

export const dynamic = 'force-dynamic';

// REW4RD production readiness: stricter than the shared liveness route.
// Never returns secret values; only missing variable names and storage state.
export async function GET() {
  const store = getStore();
  const missing = cloverMissing();
  const databaseUrl = (process.env.DATABASE_URL ?? '').trim();

  if (!databaseUrl || store.mode !== 'postgres') missing.push('DATABASE_URL (PostgreSQL required)');
  if (databaseUrl && !canStoreSecrets()) missing.push('TOKEN_ENCRYPTION_KEY (valid 32-byte key required)');
  if ((process.env.SESSION_SECRET ?? '').trim().length < 32) missing.push('SESSION_SECRET (32+ characters required)');
  if ((process.env.ADMIN_TOKEN ?? '').trim().length < 24) missing.push('ADMIN_TOKEN (24+ characters required)');

  const appBaseUrl = (process.env.APP_BASE_URL ?? '').trim();
  if (appBaseUrl) {
    try {
      if (new URL(appBaseUrl).protocol !== 'https:') missing.push('APP_BASE_URL (HTTPS required)');
    } catch {
      missing.push('APP_BASE_URL (valid HTTPS URL required)');
    }
  }
  if (/sandbox/i.test(cloverConfig.apiBase)) missing.push('CLOVER_API_BASE (production API required)');

  let storage = 'ok';
  try {
    await store.getKv('rew4rd:readiness');
  } catch {
    storage = 'down';
  }

  const data = {
    app: APP.key,
    storage,
    storageMode: store.mode,
    missing: [...new Set(missing)],
    commit: process.env.SOURCE_COMMIT ?? null,
  };
  return storage === 'ok' && store.mode === 'postgres' && data.missing.length === 0
    ? ok(data)
    : fail('Not ready', 503, data);
}
