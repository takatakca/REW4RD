// REW4RDS: codes stored hashed, partial redemption, reloads, liability, Québec rules, Clover tender.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cardByCode, cleanCode, ensureTender, issueCard, liability, recentEntries, redeemCard, reloadCard, TENDER_KEY } from '@/lib/domain/giftcards';
import { getStore } from '@/lib/core/store';
import { connect, fakeClover, MID } from './helpers';

let tenders: any[] = [];
let calls: ReturnType<typeof fakeClover>;
beforeEach(async () => {
  tenders = [];
  calls = fakeClover([(u, init) => (u.pathname.endsWith('/tenders') ? (init?.method === 'POST' ? { id: 'TENDER000001' } : { elements: tenders }) : undefined)]);
  await connect();
});
afterEach(() => vi.unstubAllGlobals());

describe('gift cards', () => {
  it('issues a 16-character code, stores only its hash, no expiry', async () => {
    expect(await issueCard(MID, 100)).toMatchObject({ ok: false });
    const r = await issueCard(MID, 5000, { phone: '514 555 0101' });
    if (!r.ok) throw new Error(r.error);
    expect(r.code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/);
    const stored = JSON.stringify(await getStore().list('cards'));
    expect(stored).not.toContain(cleanCode(r.code));
    expect(stored).not.toMatch(/expir/i);
    expect((await cardByCode(MID, r.code.toLowerCase().replace(/-/g, ' ')))?.card.balanceCents).toBe(5000);
    expect(await cardByCode('OTHERMERCHANT', r.code)).toBeNull();
  });

  it('redeems partially, never below zero, once per order; reloads', async () => {
    const r = await issueCard(MID, 2000);
    if (!r.ok) throw new Error(r.error);
    expect(await redeemCard(MID, r.code, 1500, { orderId: 'ORDER0000001' })).toEqual({ ok: true, usedCents: 1500, balanceCents: 500 });
    expect(await redeemCard(MID, r.code, 1500, { orderId: 'ORDER0000001' })).toMatchObject({ ok: false, error: 'Already redeemed on this order.' });
    expect(await redeemCard(MID, r.code, 250, { orderId: 'ORDER0000001' })).toMatchObject({ ok: false, error: 'Already redeemed on this order.' });
    expect((await cardByCode(MID, r.code))?.card.balanceCents).toBe(500);
    expect(await redeemCard(MID, r.code, 1500, { orderId: 'ORDER0000002' })).toEqual({ ok: true, usedCents: 500, balanceCents: 0 });
    expect(await redeemCard(MID, r.code, 100, { orderId: 'ORDER0000003' })).toMatchObject({ ok: false, error: 'The card is empty.' });
    expect(await reloadCard(MID, r.code, 2500)).toEqual({ ok: true, balanceCents: 2500 });
    expect(await redeemCard(MID, 'WRONG-CODE', 100, { orderId: 'ORDER0000004' })).toMatchObject({ ok: false, error: 'Unknown card.' });
    expect(await redeemCard(MID, r.code, 100, { orderId: '   ' })).toMatchObject({ ok: false, error: 'Clover order ID is required.' });
    expect((await cardByCode(MID, r.code))?.card.balanceCents).toBe(2500);
    expect(await liability(MID)).toMatchObject({ cards: 1, liabilityCents: 2500, issuedCents: 2000 });
  });

  it('two simultaneous redemptions on one order, different amounts, debit once', async () => {
    const r = await issueCard(MID, 2000);
    if (!r.ok) throw new Error(r.error);
    const out = await Promise.all([
      redeemCard(MID, r.code, 800, { orderId: 'ORDER0000009' }),
      redeemCard(MID, r.code, 300, { orderId: 'ORDER0000009' }),
    ]);
    expect(out.filter((x) => x.ok)).toHaveLength(1);
    expect((await cardByCode(MID, r.code))?.card.balanceCents).toBe(1200);
    expect((await recentEntries(MID)).filter((e) => e.type === 'redeem')).toHaveLength(1);
  });

  it.each(['cards', 'giftledger'])('a failed %s write leaves the balance intact and the order can be retried', async (collection) => {
    const r = await issueCard(MID, 2000);
    if (!r.ok) throw new Error(r.error);
    const store = getStore();
    const put = store.put.bind(store);
    let fail = true;
    const spy = vi.spyOn(store, 'put').mockImplementation((...args: Parameters<typeof put>) => {
      if (fail && args[0] === collection) { fail = false; return Promise.reject(new Error('write failed')); }
      return put(...args);
    });
    await expect(redeemCard(MID, r.code, 800, { orderId: 'ORDER0000010' })).rejects.toThrow('write failed');
    expect((await cardByCode(MID, r.code))?.card.balanceCents).toBe(2000);
    expect(await redeemCard(MID, r.code, 800, { orderId: 'ORDER0000010' })).toEqual({ ok: true, usedCents: 800, balanceCents: 1200 });
    expect((await recentEntries(MID)).filter((e) => e.type === 'redeem')).toHaveLength(1);
    spy.mockRestore();
  });

  it('keeps the order closed when the balance cannot be restored either', async () => {
    const r = await issueCard(MID, 2000);
    if (!r.ok) throw new Error(r.error);
    const store = getStore();
    const put = store.put.bind(store);
    let cardWrites = 0;
    const spy = vi.spyOn(store, 'put').mockImplementation((...args: Parameters<typeof put>) => {
      if (args[0] === 'giftledger' || (args[0] === 'cards' && ++cardWrites > 1)) return Promise.reject(new Error('write failed'));
      return put(...args);
    });
    await expect(redeemCard(MID, r.code, 800, { orderId: 'ORDER0000011' })).rejects.toThrow('write failed');
    spy.mockRestore();
    expect(await redeemCard(MID, r.code, 800, { orderId: 'ORDER0000011' })).toMatchObject({ ok: false, error: 'Already redeemed on this order.' });
    expect((await cardByCode(MID, r.code))?.card.balanceCents).toBe(1200);
  });

  it('two redemptions at the same time cannot spend the same balance twice', async () => {
    const r = await issueCard(MID, 1000);
    if (!r.ok) throw new Error(r.error);
    const [a, b] = await Promise.all([redeemCard(MID, r.code, 800, { orderId: 'ORDER0000002' }), redeemCard(MID, r.code, 800, { orderId: 'ORDER0000003' })]);
    expect([a, b].map((x) => (x.ok ? x.usedCents : 0)).sort()).toEqual([200, 800]);
    expect((await cardByCode(MID, r.code))?.card.balanceCents).toBe(0);
  });

  it('creates the Clover tender once', async () => {
    expect(await ensureTender(MID)).toBe('created');
    expect(calls.find((c) => c.method === 'POST' && c.path.endsWith('/tenders'))?.body).toMatchObject({ labelKey: TENDER_KEY, label: 'Carte-cadeau REW4RDS' });
    tenders = [{ labelKey: TENDER_KEY }];
    expect(await ensureTender(MID)).toBe('exists');
  });
});
