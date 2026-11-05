import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { fetchListings, type Listing } from '@/lib/listings';
import { ListingCard } from './ListingCard';

/** Searchable grid of public rental listings. */
export function ListingsBrowser() {
  const [items, setItems] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');

  useEffect(() => { fetchListings().then(setItems).catch(() => setItems([])).finally(() => setLoading(false)); }, []);
  const types = useMemo(() => [...new Set(items.map((i) => i.property_type))], [items]);
  const shown = items.filter((i) => (type === 'all' || i.property_type === type) &&
    (!q || `${i.name} ${i.city} ${i.address} ${i.description}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ville, quartier, type…" className="pl-9 rounded-xl" />
        </div>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="sm:w-48 rounded-xl"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les types</SelectItem>
            {types.map((t) => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {loading ? <p className="text-muted-foreground text-sm">Chargement des logements…</p>
        : !shown.length ? <p className="text-muted-foreground text-sm rounded-xl border p-6 text-center">Aucun logement disponible pour le moment.</p>
        : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">{shown.map((l) => <ListingCard key={l.id} l={l} />)}</div>}
    </div>
  );
}
