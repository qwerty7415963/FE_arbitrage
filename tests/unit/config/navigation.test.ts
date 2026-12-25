import { describe, it, expect } from 'vitest';
import {
  MORE_NAV_ITEMS,
  MOBILE_NAV_ITEMS,
  PRIMARY_NAV_ITEMS,
  isAnyNavItemActive,
  isNavItemActive,
  stripLocalePrefix,
} from '@/config/navigation';

describe('navigation config', () => {
  it('PRIMARY_NAV_ITEMS has 4 items in D2 order', () => {
    expect(PRIMARY_NAV_ITEMS).toHaveLength(4);
    expect(PRIMARY_NAV_ITEMS.map((item) => item.href)).toEqual([
      '/traders/overview',
      '/traders',
      '/funding-arbitrage',
      '/groups',
    ]);
    expect(PRIMARY_NAV_ITEMS.map((item) => item.labelKey)).toEqual([
      'overview',
      'scanner',
      'fundingArbitrage',
      'groups',
    ]);
  });

  it('MORE_NAV_ITEMS has 3 items in D3 order with copyTrade feature', () => {
    expect(MORE_NAV_ITEMS).toHaveLength(3);
    expect(MORE_NAV_ITEMS.map((item) => item.href)).toEqual([
      '/copy-trade',
      '/strategy-bot',
      '/settings',
    ]);
    expect(MORE_NAV_ITEMS.map((item) => item.labelKey)).toEqual([
      'copyTrade',
      'strategyBot',
      'settings',
    ]);
    expect(MORE_NAV_ITEMS.find((item) => item.href === '/copy-trade')?.feature).toBe('copyTrade');
    expect(MORE_NAV_ITEMS.filter((item) => item.feature !== undefined)).toHaveLength(1);
  });

  it('MOBILE_NAV_ITEMS has 5 items with scanner as mobilePrimary', () => {
    expect(MOBILE_NAV_ITEMS).toHaveLength(5);
    expect(MOBILE_NAV_ITEMS.map((item) => item.href)).toEqual([
      '/traders/overview',
      '/groups',
      '/traders',
      '/funding-arbitrage',
      '/settings',
    ]);
    expect(MOBILE_NAV_ITEMS.filter((item) => item.mobilePrimary)).toHaveLength(1);
    expect(MOBILE_NAV_ITEMS.find((item) => item.mobilePrimary)?.href).toBe('/traders');
  });

  it('every href is unique within each nav list', () => {
    for (const items of [PRIMARY_NAV_ITEMS, MORE_NAV_ITEMS, MOBILE_NAV_ITEMS]) {
      expect(new Set(items.map((item) => item.href)).size).toBe(items.length);
    }
  });
});

describe('stripLocalePrefix', () => {
  const locales = ['vi', 'en'];

  it('strips a leading locale segment', () => {
    expect(stripLocalePrefix('/en/traders', locales)).toBe('/traders');
    expect(stripLocalePrefix('/vi/groups/g1', locales)).toBe('/groups/g1');
  });

  it('maps a bare locale to root', () => {
    expect(stripLocalePrefix('/vi', locales)).toBe('/');
    expect(stripLocalePrefix('/en', locales)).toBe('/');
  });

  it('leaves non-locale prefixes and unprefixed paths untouched', () => {
    expect(stripLocalePrefix('/english/traders', locales)).toBe('/english/traders');
    expect(stripLocalePrefix('/traders', locales)).toBe('/traders');
    expect(stripLocalePrefix('/strategy-bot/abc', locales)).toBe('/strategy-bot/abc');
  });
});

describe('isNavItemActive', () => {
  it('matches exact paths', () => {
    expect(isNavItemActive('/traders/overview', '/traders/overview')).toBe(true);
    expect(isNavItemActive('/funding-arbitrage', '/funding-arbitrage')).toBe(true);
    expect(isNavItemActive('/settings', '/settings')).toBe(true);
  });

  it('matches nested paths', () => {
    expect(isNavItemActive('/traders/0xabc', '/traders')).toBe(true);
    expect(isNavItemActive('/strategy-bot/123', '/strategy-bot')).toBe(true);
    expect(isNavItemActive('/groups/g1', '/groups')).toBe(true);
    expect(isNavItemActive('/funding-arbitrage/x', '/funding-arbitrage')).toBe(true);
  });

  it('never matches scanner against the overview subtree', () => {
    expect(isNavItemActive('/traders/overview', '/traders/overview')).toBe(true);
    expect(isNavItemActive('/traders/overview', '/traders')).toBe(false);
    expect(isNavItemActive('/traders/overview/account/whale', '/traders/overview')).toBe(true);
    expect(isNavItemActive('/traders/overview/account/whale', '/traders')).toBe(false);
  });

  it('returns false for unrelated paths and root', () => {
    expect(isNavItemActive('/settings', '/strategies')).toBe(false);
    expect(isNavItemActive('/', '/traders/overview')).toBe(false);
    expect(isNavItemActive('/', '/traders')).toBe(false);
    expect(isNavItemActive('/', '/groups')).toBe(false);
  });
});

describe('isAnyNavItemActive', () => {
  it('matches any More destination', () => {
    expect(isAnyNavItemActive('/strategy-bot/123', MORE_NAV_ITEMS)).toBe(true);
    expect(isAnyNavItemActive('/settings', MORE_NAV_ITEMS)).toBe(true);
    expect(isAnyNavItemActive('/copy-trade/abc', MORE_NAV_ITEMS)).toBe(true);
  });

  it('returns false for non-More routes', () => {
    expect(isAnyNavItemActive('/traders', MORE_NAV_ITEMS)).toBe(false);
  });
});
