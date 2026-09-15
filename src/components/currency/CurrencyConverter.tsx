 import { useState } from 'react';
 import { ArrowRightLeft, RefreshCw, Globe } from 'lucide-react';
 import { useCurrencyConverter } from '@/hooks/useCurrencyConverter';
 import { ExtendedCurrency, CURRENCY_CONFIG, ALL_CURRENCIES, isZeroDecimalCurrency } from '@/types/invoice';
 import { Button } from '@/components/ui/button';
 import { Input } from '@/components/ui/input';
 import { Label } from '@/components/ui/label';
 import {
   Select,
   SelectContent,
   SelectItem,
   SelectTrigger,
   SelectValue,
 } from '@/components/ui/select';
 import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
 
 interface CurrencyConverterProps {
   onSelectCurrency?: (currency: ExtendedCurrency, convertedAmount: number) => void;
   initialAmount?: number;
   initialCurrency?: ExtendedCurrency;
 }
 
 export default function CurrencyConverter({
   onSelectCurrency,
   initialAmount = 100,
   initialCurrency = 'USD',
 }: CurrencyConverterProps) {
   const { convert, formatCurrency, getConversionPreview, loading, lastUpdated } =
     useCurrencyConverter();
 
   const [amount, setAmount] = useState(initialAmount);
   const [fromCurrency, setFromCurrency] = useState<ExtendedCurrency>(initialCurrency);
   const [toCurrency, setToCurrency] = useState<ExtendedCurrency>('EUR');
 
   const currencies: ExtendedCurrency[] = ALL_CURRENCIES;
   const convertedAmount = convert(amount, fromCurrency, toCurrency);
   const preview = getConversionPreview(amount, fromCurrency);
 
   const swapCurrencies = () => {
     setFromCurrency(toCurrency);
     setToCurrency(fromCurrency);
   };
 
   return (
     <Card>
       <CardHeader className="pb-3">
         <CardTitle className="text-base flex items-center gap-2">
           <Globe className="w-4 h-4 text-primary" />
           Convertisseur de Devises
         </CardTitle>
       </CardHeader>
       <CardContent className="space-y-4">
         <div className="flex items-end gap-2">
           <div className="flex-1 space-y-2">
             <Label className="text-xs">Montant</Label>
             <Input
               type="number"
               value={amount}
               onChange={(e) => setAmount(Number(e.target.value))}
               className="input-oredy"
             />
           </div>
           <div className="flex-1 space-y-2">
             <Label className="text-xs">De</Label>
             <Select
               value={fromCurrency}
               onValueChange={(v) => setFromCurrency(v as ExtendedCurrency)}
             >
               <SelectTrigger className="input-oredy">
                 <SelectValue />
               </SelectTrigger>
               <SelectContent>
                 {currencies.map((c) => (
                   <SelectItem key={c} value={c}>
                     {CURRENCY_CONFIG[c].symbol} {c}
                   </SelectItem>
                 ))}
               </SelectContent>
             </Select>
           </div>
           <Button
             variant="ghost"
             size="icon"
             onClick={swapCurrencies}
             className="shrink-0"
           >
             <ArrowRightLeft className="w-4 h-4" />
           </Button>
           <div className="flex-1 space-y-2">
             <Label className="text-xs">Vers</Label>
             <Select
               value={toCurrency}
               onValueChange={(v) => setToCurrency(v as ExtendedCurrency)}
             >
               <SelectTrigger className="input-oredy">
                 <SelectValue />
               </SelectTrigger>
               <SelectContent>
                 {currencies.map((c) => (
                   <SelectItem key={c} value={c}>
                     {CURRENCY_CONFIG[c].symbol} {c}
                   </SelectItem>
                 ))}
               </SelectContent>
             </Select>
           </div>
         </div>
 
         <div className="bg-primary/10 rounded-lg p-4 text-center">
           <p className="text-sm text-muted-foreground mb-1">Résultat</p>
           <p className="text-2xl font-bold text-primary">
             {formatCurrency(convertedAmount, toCurrency)}
           </p>
         </div>
 
         {onSelectCurrency && (
           <Button
             onClick={() => onSelectCurrency(toCurrency, convertedAmount)}
             className="w-full btn-oredy"
           >
             Utiliser cette devise
           </Button>
         )}
 
         <div className="pt-4 border-t">
           <p className="text-xs text-muted-foreground mb-2">
             Aperçu dans toutes les devises
           </p>
           <div className="grid grid-cols-2 gap-2">
             {currencies
               .filter((c) => c !== fromCurrency)
               .map((c) => (
                 <div
                   key={c}
                   className="flex items-center justify-between p-2 bg-muted/50 rounded text-sm"
                 >
                   <span className="text-muted-foreground">
                     {CURRENCY_CONFIG[c].symbol}
                   </span>
                   <span className="font-medium">
                     {preview[c].toLocaleString(undefined, {
                       maximumFractionDigits: c === 'CDF' || c === 'XAF' || c === 'XOF' ? 0 : 2,
                     })}
                   </span>
                 </div>
               ))}
           </div>
         </div>
 
         {lastUpdated && (
           <p className="text-xs text-muted-foreground text-center">
             Taux mis à jour: {lastUpdated.toLocaleDateString('fr-FR')}
           </p>
         )}
       </CardContent>
     </Card>
   );
 }