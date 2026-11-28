import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ShoppingBag, MessageCircle, Store } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { SiteHeader } from '@/components/public/SiteHeader';
import { SiteFooter } from '@/components/public/SiteFooter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
type Listing = { id: string; name: string; description: string | null; image_url: string; price: number; currency: string; category: string | null; unit: string; available_quantity: number; seller: string; order_phone: string };
export default function Boutique() {
  const [products, setProducts] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const load = async () => {
    setLoading(true); setError(false);
    const { data, error } = await supabase.rpc('get_public_shop_products');
    if (error) setError(true); else setProducts((data || []) as unknown as Listing[]);
    setLoading(false);
  };
  useEffect(() => { document.title = 'FACELECT Boutique — Produits disponibles'; load(); }, []);
  const categories = Array.from(new Set(products.map(p => p.category).filter((c): c is string => Boolean(c))));
  const filtered = products.filter(p => `${p.name} ${p.seller} ${p.description || ''}`.toLowerCase().includes(search.toLowerCase()) && (category === 'all' || p.category === category));
  const order = (p: Listing) => {
    const qty = quantities[p.id] || 1;
    const message = `Bonjour ${p.seller}, je souhaite commander sur FACELECT Boutique :\n${p.name} × ${qty} ${p.unit}\nTotal : ${(qty * p.price).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} ${p.currency}\nMerci de confirmer la disponibilité, le paiement et la livraison.\n${window.location.origin}/boutique`;
    window.open(`https://wa.me/${p.order_phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  };
  return <div className="min-h-screen bg-background"><SiteHeader /><main>
    <section className="border-b bg-muted/40"><div className="container mx-auto px-4 py-8 md:py-10"><div className="flex flex-wrap justify-between items-center gap-4"><div><div className="flex items-center gap-3"><Store className="w-8 h-8 text-primary" /><h1 className="text-3xl font-bold">FACELECT Boutique</h1></div><p className="mt-3 text-muted-foreground">Des produits disponibles, des vendeurs à contacter directement.</p></div><Link to="/stock"><Button variant="outline">Mes produits</Button></Link></div></div></section>
    <section className="container mx-auto px-4 py-8 space-y-6"><div className="flex flex-col sm:flex-row gap-3"><div className="relative flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-10" aria-label="Rechercher dans la boutique" placeholder="Produit, vendeur…" value={search} onChange={e => setSearch(e.target.value)} /></div><Select value={category} onValueChange={setCategory}><SelectTrigger className="sm:w-56"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Toutes les catégories</SelectItem>{categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div>
    {loading ? <p className="py-16 text-center text-muted-foreground">Chargement des produits…</p> : error ? <div className="text-center py-16"><p>La boutique est momentanément indisponible.</p><Button variant="outline" onClick={load} className="mt-4">Réessayer</Button></div> : filtered.length ? <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">{filtered.map(p => <article key={p.id} className="border rounded-xl overflow-hidden bg-card"><div className="aspect-square bg-muted/30"><img src={p.image_url} alt={p.name} className="w-full h-full object-contain" loading="lazy" /></div><div className="p-4 space-y-3"><p className="text-xs text-muted-foreground flex items-center gap-1"><Store className="h-3 w-3" />{p.seller}</p><h2 className="font-semibold break-words">{p.name}</h2>{p.description && <p className="text-sm text-muted-foreground line-clamp-3">{p.description}</p>}<p className="text-lg font-bold break-words">{Number(p.price).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} {p.currency}</p><Badge variant="secondary">Disponible · {p.available_quantity} {p.unit}</Badge><div className="flex gap-2"><Input type="number" min={1} max={p.available_quantity} step={1} className="w-20 shrink-0" aria-label={`Quantité de ${p.name}`} value={quantities[p.id] || 1} onChange={e => setQuantities(q => ({ ...q, [p.id]: Math.min(p.available_quantity, Math.max(1, Math.floor(Number(e.target.value) || 1))) }))} /><Button className="flex-1 gap-2 min-w-0" onClick={() => order(p)}><MessageCircle className="w-4 h-4 shrink-0" />Commander</Button></div></div></article>)}</div> : <div className="text-center py-16"><ShoppingBag className="w-12 h-12 mx-auto text-muted-foreground mb-4" /><h2 className="font-semibold">{products.length ? 'Aucun produit correspondant' : 'Aucun produit publié pour le moment'}</h2></div>}
    </section></main><SiteFooter /></div>;
}
