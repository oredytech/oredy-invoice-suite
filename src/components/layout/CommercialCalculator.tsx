import { useEffect, useState } from 'react';
import { Calculator, Delete, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { calculate, percentOperand, commercialTotal, CommercialMode, Operation } from '@/lib/commercialCalculator';

export function CommercialCalculator() {
  const [open, setOpen] = useState(false), [tab, setTab] = useState('simple');
  const [value, setValue] = useState('0'), [base, setBase] = useState<string | null>(null);
  const [op, setOp] = useState<Operation | null>(null), [fresh, setFresh] = useState(false);
  const [memory, setMemory] = useState('0'), [error, setError] = useState('');
  const [mode, setMode] = useState<CommercialMode>('tva'), [amount, setAmount] = useState(''), [rate, setRate] = useState('');
  function press(key: string) {
    setError('');
    try {
      if (/^\d$/.test(key) || key === '.') { setValue(previous => fresh ? (key === '.' ? '0.' : key) : key === '.' ? (previous.includes('.') ? previous : previous + '.') : previous === '0' ? key : previous.length < 16 ? previous + key : previous); setFresh(false); }
      else if (key === 'C') { setValue('0'); setBase(null); setOp(null); setFresh(false); }
      else if (key === '⌫') { setValue(value.length > 1 ? value.slice(0, -1) : '0'); setFresh(false); }
      else if (key === '±') setValue(calculate('0', '-', value));
      else if (key === '%') { setValue(percentOperand(base, op, value)); }
      else if (key === '=') { if (base !== null && op) { setValue(calculate(base, op, value)); setBase(null); setOp(null); setFresh(true); } }
      else if (['+', '-', '×', '÷'].includes(key)) { const next = base !== null && op && !fresh ? calculate(base, op, value) : value; setBase(next); setValue(next); setOp(key as Operation); setFresh(true); }
      else if (key === 'MC') setMemory('0');
      else if (key === 'MR') { setValue(memory); setFresh(true); }
      else if (key === 'M+') setMemory(calculate(memory, '+', value));
      else if (key === 'M−') setMemory(calculate(memory, '-', value));
    } catch (e) { setError(e instanceof Error ? e.message : 'Calcul impossible'); }
  }
  useEffect(() => {
    if (!open || tab !== 'simple') return;
    const listener = (e: KeyboardEvent) => { const key = e.key === 'Enter' ? '=' : e.key === 'Backspace' ? '⌫' : e.key === '*' ? '×' : e.key === '/' ? '÷' : e.key === ',' ? '.' : e.key === 'Escape' ? '' : e.key; if (/^[\d.+\-%=]$/.test(key) || ['⌫', '×', '÷'].includes(key)) { e.preventDefault(); press(key); } };
    window.addEventListener('keydown', listener); return () => window.removeEventListener('keydown', listener);
  });
  let total = '', commercialError = '';
  if (amount && rate) { try { total = commercialTotal(mode, amount.replace(',', '.'), rate.replace(',', '.')); } catch (e) { commercialError = e instanceof Error ? e.message : 'Valeur invalide'; } }
  const labels = { tva: 'Total TTC', remise: 'Après remise', marge: 'Prix de vente', monnaie: 'Monnaie à rendre' };
  return <>
    <Button size="icon" className="h-9 w-9 shrink-0 bg-background text-primary border border-primary/30 shadow-sm hover:bg-muted" aria-label="Calculatrice" title="Calculatrice" onClick={() => setOpen(true)}><Calculator className="h-5 w-5" strokeWidth={2.5} /></Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto p-4"><DialogHeader><DialogTitle className="flex items-center gap-2"><Calculator className="h-5 w-5 text-primary" />Calculatrice</DialogTitle></DialogHeader>
      <Tabs value={tab} onValueChange={setTab}><TabsList className="grid w-full grid-cols-2"><TabsTrigger value="simple">Calcul</TabsTrigger><TabsTrigger value="commerce">Commerce</TabsTrigger></TabsList>
        <TabsContent value="simple" className="space-y-2"><div className="rounded-lg border bg-muted p-3 text-right" data-no-translate><p className="h-4 text-xs text-muted-foreground">{base !== null ? `${base} ${op}` : memory !== '0' ? 'M' : ''}</p><output aria-label="Résultat" className="block overflow-x-auto text-2xl font-semibold tabular-nums">{value.replace('.', ',')}</output></div>
          <div className="grid grid-cols-4 gap-1">{['MC', 'MR', 'M+', 'M−'].map(key => <Button key={key} className="h-7" size="sm" variant="ghost" onClick={() => press(key)}>{key}</Button>)}</div>
          <div className="grid grid-cols-4 gap-1.5">{['C', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '-', '1', '2', '3', '+', '⌫', '0', '.', '='].map(key => <Button key={key} className="h-9 text-lg" variant={key === '=' ? 'default' : ['+', '-', '×', '÷', '%'].includes(key) ? 'secondary' : 'outline'} aria-label={key === '⌫' ? 'Effacer le dernier chiffre' : key} onClick={() => press(key)}>{key === '⌫' ? <Delete className="h-5 w-5" /> : key === '.' ? ',' : key}</Button>)}</div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </TabsContent>
        <TabsContent value="commerce" className="space-y-3"><div className="grid grid-cols-2 gap-1">{(['tva', 'remise', 'marge', 'monnaie'] as const).map(m => <Button size="sm" key={m} variant={mode === m ? 'default' : 'outline'} onClick={() => { setMode(m); setRate(''); }}>{({ tva: 'TVA', remise: 'Remise', marge: 'Marge', monnaie: 'Monnaie' })[m]}</Button>)}</div>
          <div className="space-y-1"><Label htmlFor="calc-amount">{mode === 'marge' ? 'Prix d’achat' : mode === 'monnaie' ? 'Montant à payer' : 'Montant initial'}</Label><Input id="calc-amount" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></div>
          <div className="space-y-1"><Label htmlFor="calc-rate">{mode === 'monnaie' ? 'Montant reçu' : mode === 'marge' ? 'Marge sur prix de vente (%)' : mode === 'tva' ? 'TVA (%)' : 'Remise (%)'}</Label><Input id="calc-rate" inputMode="decimal" value={rate} onChange={e => setRate(e.target.value)} /></div>
          <div className="rounded-lg bg-muted p-3"><p className="text-sm text-muted-foreground">{labels[mode]}</p><output aria-label="Résultat commercial" className="block overflow-x-auto text-2xl font-semibold tabular-nums" data-no-translate>{total || '—'}</output></div>
          {commercialError && <p role="alert" className="text-sm text-destructive">{commercialError}</p>}
        </TabsContent>
      </Tabs><Button variant="ghost" size="sm" className="w-full" onClick={() => { void navigator.clipboard?.writeText(tab === 'simple' ? value : total); }} disabled={tab !== 'simple' && !total}><Copy className="mr-2 h-4 w-4" />Copier le résultat</Button>
    </DialogContent></Dialog>
  </>;
}