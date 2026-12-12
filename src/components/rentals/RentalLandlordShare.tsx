import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Share2, Copy, MessageCircle, Check, X, Link2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { rentalSharePath, rentalShareMessage } from '@/lib/rentalSharing';
import type { TenantRental } from '@/lib/tenantRentals';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { toast } from 'sonner';

export function RentalLandlordShare({ rental, publish }: { rental: TenantRental; publish: (r: TenantRental) => Promise<TenantRental> }) {
  const { user, isOnline } = useOfflineAuth();
  const client = useQueryClient();
  const [open, setOpen] = useState(false), [name, setName] = useState(''), [url, setUrl] = useState('');
  const queryKey = ['rental-landlord-share', user?.id, rental.id];
  const { data: share } = useQuery({ queryKey, enabled: !!user && isOnline && !user.isOffline, refetchInterval: open ? 15000 : false,
    queryFn: async () => { const { data, error } = await supabase.from('tenant_rental_shares').select('id,tenant_name,enabled,status,claimant_email,public_token').eq('rental_id', rental.id).eq('tenant_user_id', user!.id).maybeSingle(); if (error) throw error; return data; } });
  const action = useMutation({ mutationFn: async ({ kind }: { kind: 'create' | 'rotate' | 'disable' | 'approve' | 'reject' }) => {
    if (kind === 'create' || kind === 'rotate') {
      await publish(rental);
      const { data, error } = await supabase.rpc('create_tenant_rental_share', { p_rental_id: rental.id, p_tenant_name: name.trim(), p_rotate: kind === 'rotate' });
      if (error) throw error;
      setUrl(`${window.location.origin}${rentalSharePath(data)}`);
    } else if (kind === 'disable') {
      const { error } = await supabase.rpc('disable_tenant_rental_share', { p_rental_id: rental.id }); if (error) throw error; setUrl('');
    } else {
      if (!share) throw new Error('Aucune demande');
      const { error } = await supabase.rpc('review_tenant_rental_claim', { p_share_id: share.id, p_accept: kind === 'approve' }); if (error) throw error;
      toast.success(kind === 'approve' ? 'Le logement et le bail sont maintenant dans le compte du bailleur.' : 'Demande refusée et ancien lien désactivé.');
      if (kind === 'reject') setUrl('');
    }
  }, onSuccess: () => { void client.invalidateQueries({ queryKey }); }, onError: (e: Error) => toast.error(e.message) });
  const currentUrl = url || (share?.enabled ? `${window.location.origin}${rentalSharePath(share.public_token)}` : '');
  return <>
    <Button variant="outline" onClick={() => { setName(share?.tenant_name || ''); setUrl(''); setOpen(true); }}><Share2 className="mr-2 h-4 w-4" />Partager au bailleur</Button>
    {share?.status === 'pending' && <p className="w-full text-sm text-primary">Le bailleur demande le rattachement. Ouvrez « Partager au bailleur » pour vérifier son compte.</p>}
    {share?.status === 'accepted' && <p className="w-full text-sm text-muted-foreground">Location rattachée au compte du bailleur.</p>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Partager ma location au bailleur</DialogTitle><DialogDescription>Ce lien secret montre le logement, les coordonnées du bailleur, les dates, la garantie, les notes et les paiements déclarés. Partagez-le uniquement avec votre bailleur.</DialogDescription></DialogHeader>
      <div className="space-y-1"><Label htmlFor={`share-name-${rental.id}`}>Votre nom pour le bailleur</Label><Input id={`share-name-${rental.id}`} value={name} maxLength={120} onChange={e => setName(e.target.value)} /></div>
      <Button disabled={action.isPending || !isOnline || user?.isOffline || name.trim().length < 2} onClick={() => action.mutate({ kind: 'create' })}><Link2 className="mr-2 h-4 w-4" />{action.isPending ? 'Enregistrement…' : currentUrl ? 'Actualiser le lien' : 'Créer le lien de partage'}</Button>
      {currentUrl && <div className="space-y-2"><Label htmlFor={`share-url-${rental.id}`}>Lien privé de la location</Label><Input id={`share-url-${rental.id}`} readOnly value={currentUrl} data-no-translate /><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(currentUrl); toast.success('Lien copié'); } catch { toast.error('Sélectionnez et copiez le lien affiché.'); } }}><Copy className="mr-2 h-4 w-4" />Copier le lien</Button><Button asChild><a href={`https://wa.me/${rental.landlord_phone.replace(/\D/g, '')}?text=${encodeURIComponent(rentalShareMessage(rental.name, currentUrl))}`} target="_blank" rel="noreferrer"><MessageCircle className="mr-2 h-4 w-4" />WhatsApp</a></Button></div></div>}
      {share?.status === 'pending' && <div className="space-y-2 rounded-xl border p-3"><p className="font-medium">Demande du bailleur</p><p className="break-all text-sm" data-no-translate>{share.claimant_email}</p><p className="text-sm text-muted-foreground">Vérifiez cette adresse avec votre bailleur avant d’accepter. Le logement et le bail seront ajoutés à ce compte.</p><div className="flex gap-2"><Button disabled={action.isPending || !isOnline} onClick={() => { if (window.confirm('Confirmez-vous que cette adresse appartient à votre bailleur ?')) action.mutate({ kind: 'approve' }); }}><Check className="mr-2 h-4 w-4" />Accepter</Button><Button variant="outline" disabled={action.isPending || !isOnline} onClick={() => action.mutate({ kind: 'reject' })}><X className="mr-2 h-4 w-4" />Refuser</Button></div></div>}
      {share?.status === 'accepted' && <p className="text-sm text-primary">Rattachement confirmé. Les paiements déclarés restent à vérifier par le bailleur et ne deviennent pas automatiquement des recettes.</p>}
      {currentUrl && <div className="flex flex-wrap gap-2"><Button variant="ghost" disabled={action.isPending || !isOnline || name.trim().length < 2} onClick={() => { if (window.confirm('Remplacer le lien ? L’ancien ne fonctionnera plus.')) action.mutate({ kind: 'rotate' }); }}>Remplacer le lien</Button><Button variant="ghost" disabled={action.isPending || !isOnline} onClick={() => action.mutate({ kind: 'disable' })}>Désactiver le lien</Button></div>}
      {!isOnline && <p className="text-sm text-muted-foreground">La création du lien et le rattachement nécessitent internet.</p>}
    </DialogContent></Dialog>
  </>;
}