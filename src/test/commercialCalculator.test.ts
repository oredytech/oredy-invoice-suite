import { describe, it, expect } from 'vitest';
import { calculate, percentOperand, commercialTotal } from '@/lib/commercialCalculator';
describe('commercial calculator', () => {
  it('adds decimal money precisely', () => expect(calculate('0.1', '+', '0.2')).toBe('0.3'));
  it('supports all four operations', () => { expect(calculate('10', '-', '3')).toBe('7'); expect(calculate('12', '×', '3')).toBe('36'); expect(calculate('12', '÷', '4')).toBe('3'); });
  it('rejects division by zero', () => expect(() => calculate('10', '÷', '0')).toThrow());
  it('applies commercial percentage to addition', () => expect(calculate('200', '+', percentOperand('200', '+', '10'))).toBe('220'));
  it('uses fractional percentage for multiplication', () => expect(calculate('200', '×', percentOperand('200', '×', '10'))).toBe('20'));
  it('calculates VAT', () => expect(commercialTotal('tva', '100', '16')).toBe('116.00'));
  it('calculates discount', () => expect(commercialTotal('remise', '200', '10')).toBe('180.00'));
  it('calculates sales margin rather than markup', () => expect(commercialTotal('marge', '80', '20')).toBe('100.00'));
  it('calculates change', () => expect(commercialTotal('monnaie', '12.25', '20')).toBe('7.75'));
  it('shows negative change when payment is insufficient', () => expect(commercialTotal('monnaie', '20', '15')).toBe('-5.00'));
  it('rejects impossible margin', () => expect(() => commercialTotal('marge', '80', '100')).toThrow());
  it('rejects excessive discount', () => expect(() => commercialTotal('remise', '80', '101')).toThrow());
});