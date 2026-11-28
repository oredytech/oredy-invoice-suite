import { useState } from 'react';
import { ChevronsUpDown } from 'lucide-react';
import type { Product } from '@/hooks/useProducts';
import type { SubscriptionService } from '@/hooks/useSubscriptionServices';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

export default function CreditCatalogPicker({ products, services, value, onChange }: {
  products: Product[]; services: SubscriptionService[]; value: string; onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const name = value.startsWith('product:') ? products.find(p => `product:${p.id}` === value)?.name : services.find(s => `service:${s.id}` === value)?.name;
  const choose = (id: string) => { onChange(id); setOpen(false); };
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild><Button variant="outline" role="combobox" aria-label="Produit ou service disponible" aria-expanded={open} className="w-full justify-between gap-2 h-auto min-h-10 text-left">
      <span className="min-w-0 break-words">{name || 'Choisir un produit ou service'}</span><ChevronsUpDown className="h-4 w-4 shrink-0" />
    </Button></PopoverTrigger>
    <PopoverContent className="p-0 w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)]" align="start">
      <Command><CommandInput placeholder="Rechercher un nom ou une référence…" /><CommandList>
        <CommandEmpty>Aucun produit ou service correspondant.</CommandEmpty>
        <CommandGroup><CommandItem onSelect={() => choose('')}>Saisie libre</CommandItem></CommandGroup>
        <CommandGroup heading="Produits">
          {products.filter(p => p.isActive).map(p => <CommandItem key={p.id} value={`produit ${p.name} ${p.sku || ''} ${p.id}`} onSelect={() => choose(`product:${p.id}`)} className="flex flex-col items-start gap-1">
            <span className="break-words">{p.name}</span><span className="text-xs text-muted-foreground">{p.price.toLocaleString('fr-FR')} {p.currency} · stock : {p.quantityInStock} {p.unit}</span>
          </CommandItem>)}
        </CommandGroup>
        <CommandGroup heading="Services">
          {services.filter(s => s.isActive).map(s => <CommandItem key={s.id} value={`service ${s.name} ${s.id}`} onSelect={() => choose(`service:${s.id}`)} className="flex flex-col items-start gap-1">
            <span className="break-words">{s.name}</span><span className="text-xs text-muted-foreground">{s.defaultPrice.toLocaleString('fr-FR')} {s.defaultCurrency}</span>
          </CommandItem>)}
        </CommandGroup>
      </CommandList></Command>
    </PopoverContent>
  </Popover>;
}