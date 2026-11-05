import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Gift, Copy, MessageCircle, Users, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

export default function Referral() {
  const [stats, setStats] = useState<{ code: string; total: number; active: number } | null>(null);

  useEffect(() => {
    supabase.rpc('my_referral_stats').then(({ data }) => {
      const r = Array.isArray(data) ? data[0] : data;
      if (r) setStats({ code: r.code, total: Number(r.total), active: Number(r.active) });
    });
  }, []);

  const link = stats?.code ? `https://facelect.com/signup?ref=${stats.code}` : '';
  const message = `Je fais mes factures et j'encaisse par Mobile Money avec FACELECT. Essaie gratuitement : ${link}`;

  return (
    <div className="max-w-2xl mx-auto space-y-6 p-4">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Gift className="h-6 w-6 text-primary" /> Parrainage</h1>
        <p className="text-muted-foreground text-sm">Invitez vos proches et partenaires à utiliser FACELECT.</p>
      </div>
      <Card className="rounded-xl">
        <CardHeader><CardTitle className="text-base">Votre lien de parrainage</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Input readOnly value={link || 'Chargement…'} />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => { navigator.clipboard.writeText(link); toast.success('Lien copié'); }} disabled={!link}><Copy className="h-4 w-4 mr-2" />Copier</Button>
            <Button variant="outline" disabled={!link} onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank')}><MessageCircle className="h-4 w-4 mr-2" />Partager sur WhatsApp</Button>
          </div>
          <p className="text-xs text-muted-foreground">Code : <strong>{stats?.code ?? '—'}</strong></p>
        </CardContent>
      </Card>
      <div className="grid grid-cols-2 gap-4">
        <Card className="rounded-xl"><CardContent className="p-4"><Users className="h-5 w-5 text-primary" /><p className="text-2xl font-bold mt-2">{stats?.total ?? 0}</p><p className="text-xs text-muted-foreground">Inscrits grâce à vous</p></CardContent></Card>
        <Card className="rounded-xl"><CardContent className="p-4"><CheckCircle2 className="h-5 w-5 text-primary" /><p className="text-2xl font-bold mt-2">{stats?.active ?? 0}</p><p className="text-xs text-muted-foreground">Ont créé une facture</p></CardContent></Card>
      </div>
    </div>
  );
}
