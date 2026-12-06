import { describe, expect, it } from 'vitest';
import {
  alignedWithInterval,
  unitsForInterval,
  unitsValidForInterval,
} from './validation';

// Characterization tests for the interval/unit pairing + alignment predicates.
// TIME_UNITS_MODE_0 = ['days','weeks']; TIME_UNITS_MODE_1 = ['months','quarters','years'];
// TIME_UNITS_ALL = ['days','weeks','months','quarters','years'].

describe('unitsForInterval', () => {
  it('continuous offers all units', () => {
    expect(unitsForInterval('continuous')).toEqual([
      'days',
      'weeks',
      'months',
      'quarters',
      'years',
    ]);
  });

  it('calendar intervals offer mode-1 units', () => {
    const calendar = ['monthly', 'quarterly', 'yearly'] as const;
    for (const i of calendar) {
      expect(unitsForInterval(i)).toEqual(['months', 'quarters', 'years']);
    }
  });

  it('linear non-continuous intervals offer mode-0 units', () => {
    expect(unitsForInterval('daily')).toEqual(['days', 'weeks']);
    expect(unitsForInterval('weekly')).toEqual(['days', 'weeks']);
  });
});

describe('unitsValidForInterval', () => {
  it('continuous accepts any unit', () => {
    expect(unitsValidForInterval('continuous', 'days')).toBe(true);
    expect(unitsValidForInterval('continuous', 'years')).toBe(true);
  });

  it('calendar interval accepts only mode-1 units', () => {
    expect(unitsValidForInterval('monthly', 'months')).toBe(true);
    expect(unitsValidForInterval('monthly', 'years')).toBe(true);
    expect(unitsValidForInterval('monthly', 'days')).toBe(false);
    expect(unitsValidForInterval('monthly', 'weeks')).toBe(false);
  });

  it('linear interval accepts only mode-0 units', () => {
    expect(unitsValidForInterval('weekly', 'days')).toBe(true);
    expect(unitsValidForInterval('weekly', 'weeks')).toBe(true);
    expect(unitsValidForInterval('weekly', 'months')).toBe(false);
    expect(unitsValidForInterval('daily', 'quarters')).toBe(false);
  });
});

describe('alignedWithInterval', () => {
  it('continuous is always aligned regardless of value/unit', () => {
    expect(alignedWithInterval({ interval: 'continuous', value: 7, unit: 'days' })).toBe(true);
    expect(alignedWithInterval({ interval: 'continuous', value: 0, unit: 'years' })).toBe(true);
  });

  describe('calendar mode', () => {
    it('rejects a mode-0 unit outright', () => {
      expect(alignedWithInterval({ interval: 'monthly', value: 3, unit: 'days' })).toBe(false);
    });

    it('monthly (step 1): any whole-month value aligns', () => {
      // months = 2 * unitToMonths('months')=1 => 2; 2 % 1 === 0
      expect(alignedWithInterval({ interval: 'monthly', value: 2, unit: 'months' })).toBe(true);
      // quarters: months = 1 * 3 = 3; 3 % 1 === 0
      expect(alignedWithInterval({ interval: 'monthly', value: 1, unit: 'quarters' })).toBe(true);
    });

    it('quarterly (step 3): months must be a multiple of 3', () => {
      // 1 quarter => 3 months; 3 % 3 === 0
      expect(alignedWithInterval({ interval: 'quarterly', value: 1, unit: 'quarters' })).toBe(true);
      // 3 months => 3; aligned
      expect(alignedWithInterval({ interval: 'quarterly', value: 3, unit: 'months' })).toBe(true);
      // 2 months => 2; 2 % 3 !== 0
      expect(alignedWithInterval({ interval: 'quarterly', value: 2, unit: 'months' })).toBe(false);
    });

    it('yearly (step 12): months must be a multiple of 12', () => {
      expect(alignedWithInterval({ interval: 'yearly', value: 1, unit: 'years' })).toBe(true);
      expect(alignedWithInterval({ interval: 'yearly', value: 12, unit: 'months' })).toBe(true);
      expect(alignedWithInterval({ interval: 'yearly', value: 4, unit: 'quarters' })).toBe(true); // 12 months
      expect(alignedWithInterval({ interval: 'yearly', value: 6, unit: 'months' })).toBe(false);
    });

    it('value 0 aligns in calendar mode (0 % step === 0)', () => {
      expect(alignedWithInterval({ interval: 'quarterly', value: 0, unit: 'months' })).toBe(true);
    });
  });

  describe('daily', () => {
    it('aligns for days or weeks regardless of value', () => {
      expect(alignedWithInterval({ interval: 'daily', value: 5, unit: 'days' })).toBe(true);
      expect(alignedWithInterval({ interval: 'daily', value: 2, unit: 'weeks' })).toBe(true);
    });

    it('rejects calendar units', () => {
      expect(alignedWithInterval({ interval: 'daily', value: 1, unit: 'months' })).toBe(false);
    });
  });

  describe('weekly', () => {
    it('any week value aligns', () => {
      expect(alignedWithInterval({ interval: 'weekly', value: 3, unit: 'weeks' })).toBe(true);
    });

    it('days align only when a multiple of 7', () => {
      expect(alignedWithInterval({ interval: 'weekly', value: 7, unit: 'days' })).toBe(true);
      expect(alignedWithInterval({ interval: 'weekly', value: 14, unit: 'days' })).toBe(true);
      expect(alignedWithInterval({ interval: 'weekly', value: 10, unit: 'days' })).toBe(false);
    });

    it('value 0 days aligns (0 % 7 === 0)', () => {
      expect(alignedWithInterval({ interval: 'weekly', value: 0, unit: 'days' })).toBe(true);
    });

    it('rejects calendar units (falls through to false)', () => {
      expect(alignedWithInterval({ interval: 'weekly', value: 1, unit: 'months' })).toBe(false);
    });
  });
});
