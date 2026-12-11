import Decimal from 'decimal.js';
export type Operation = '+' | '-' | '×' | '÷';
export function calculate(a: string, op: Operation, b: string): string {
  const left = new Decimal(a), right = new Decimal(b);
  if (op === '÷' && right.isZero()) throw new Error('Division par zéro impossible');
  return (op === '+' ? left.plus(right) : op === '-' ? left.minus(right) : op === '×' ? left.times(right) : left.div(right)).toSignificantDigits(15).toString();
}
export function percentOperand(base: string | null, op: Operation | null, value: string) {
  const fraction = new Decimal(value).div(100);
  return base !== null && (op === '+' || op === '-') ? new Decimal(base).times(fraction).toString() : fraction.toString();
}
export type CommercialMode = 'tva' | 'remise' | 'marge' | 'monnaie';
export function commercialTotal(mode: CommercialMode, amount: string, second: string): string {
  const a = new Decimal(amount), b = new Decimal(second);
  if (a.isNegative() || b.isNegative()) throw new Error('Saisissez des valeurs positives');
  if ((mode === 'remise' && b.gt(100)) || (mode === 'marge' && b.gte(100))) throw new Error('Taux invalide');
  const value = mode === 'tva' ? a.times(b.div(100).plus(1))
    : mode === 'remise' ? a.times(new Decimal(1).minus(b.div(100)))
    : mode === 'marge' ? a.div(new Decimal(1).minus(b.div(100))) : b.minus(a);
  return value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}