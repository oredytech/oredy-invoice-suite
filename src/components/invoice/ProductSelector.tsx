import { useState } from 'react';
import { Package, Search } from 'lucide-react';
import { Product } from '@/hooks/useProducts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover, PopoverContent, PopoverTrigger,
} from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';

interface ProductSelectorProps {
  products: Product[];
  onSelect: (product: Product) => void;
}

export function ProductSelector({ products, onSelect }: ProductSelectorProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const activeProducts = products.filter(p => p.isActive && p.quantityInStock > 0);
  const filtered = activeProducts.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.sku?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1 text-xs h-7">
          <Package className="w-3 h-3" />
          Stock
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-2" align="start">
        <div className="relative mb-2">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
          <Input
            placeholder="Rechercher..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-7 h-8 text-sm"
          />
        </div>
        <div className="max-h-48 overflow-auto space-y-1">
          {filtered.length > 0 ? filtered.map(p => (
            <button
              key={p.id}
              className="w-full flex items-center justify-between p-2 rounded-md hover:bg-muted text-left text-sm transition-colors"
              onClick={() => { onSelect(p); setOpen(false); setSearch(''); }}
            >
              <div className="min-w-0">
                <p className="font-medium truncate">{p.name}</p>
                <p className="text-xs text-muted-foreground">{p.price.toLocaleString()} {p.currency}</p>
              </div>
              <Badge variant="secondary" className="text-xs shrink-0 ml-2">
                {p.quantityInStock} {p.unit}
              </Badge>
            </button>
          )) : (
            <p className="text-xs text-muted-foreground text-center py-4">
              {search ? 'Aucun produit trouvé' : 'Aucun produit en stock'}
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
