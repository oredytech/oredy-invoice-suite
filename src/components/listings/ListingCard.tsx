import { Link } from 'react-router-dom';
import { BedDouble, Home, MapPin } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { formatMoney } from '@/lib/rentals';
import type { Listing } from '@/lib/listings';

export function ListingCard({ l }: { l: Listing }) {
  return (
    <Link to={`/logements/${l.id}`} className="group block rounded-xl border bg-card overflow-hidden shadow-sm hover:shadow-lg transition-shadow">
      <div className="aspect-[4/3] bg-muted relative overflow-hidden">
        {l.photos?.[0] ? (
          <img src={l.photos[0]} alt={l.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground"><Home className="w-10 h-10" /></div>
        )}
        <Badge className="absolute top-2 left-2 capitalize">{l.property_type}</Badge>
      </div>
      <div className="p-3 space-y-1">
        <div className="font-semibold truncate">{l.name}</div>
        <div className="text-sm text-muted-foreground flex items-center gap-1 truncate"><MapPin className="w-3.5 h-3.5 shrink-0" />{l.city || 'Ville non précisée'}</div>
        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="font-bold text-primary break-all">{formatMoney(l.rent, l.currency)}<span className="text-xs font-normal text-muted-foreground"> /mois</span></span>
          {l.bedrooms ? <span className="text-xs text-muted-foreground flex items-center gap-1 shrink-0"><BedDouble className="w-3.5 h-3.5" />{l.bedrooms}</span> : null}
        </div>
      </div>
    </Link>
  );
}
