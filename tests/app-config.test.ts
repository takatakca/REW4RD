import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const appConfig = JSON.parse(readFileSync(resolve(process.cwd(), 'config/app.config.json'), 'utf8'));
const packageConfig = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8'));
const readmeTitle = readFileSync(resolve(process.cwd(), 'README.md'), 'utf8').split(/\r?\n/, 1)[0];

describe('REW4RD app metadata', () => {
  it('uses one canonical public product identity', () => {
    expect(appConfig.key).toBe('rew4rd');
    expect(appConfig.name).toBe('REW4RD by TAKATAK');
    expect(packageConfig.name).toBe('rew4rd-by-takatak');
    expect(packageConfig.description).toContain('REW4RD by TAKATAK');
    expect(readmeTitle).toBe('# REW4RD by TAKATAK');
  });

  it('keeps the approved CAD subscription tiers explicit', () => {
    expect(appConfig.tiers).toEqual([
      { name: 'Base', priceCadPerMonth: 50 },
      { name: 'Premium', priceCadPerMonth: 100 },
      { name: 'VIP', priceCadPerMonth: 150 },
    ]);
  });

  it('does not describe unimplemented Clover payment flows as production-ready', () => {
    expect(appConfig.summaryFr).toContain('Paiements Clover à intégrer avant production.');
    expect(appConfig.summaryEn).toContain('Clover payment flows must be integrated before production.');
  });

  it('keeps runtime secrets as variable names, not manifest values', () => {
    expect(appConfig).not.toHaveProperty('clientSecret');
    expect(appConfig).not.toHaveProperty('webhookAuth');
    expect(appConfig).not.toHaveProperty('databaseUrl');
    expect(appConfig.envVars).toContain('CLOVER_CLIENT_SECRET');
    expect(appConfig.envVars).toContain('DATABASE_URL');
  });
});
