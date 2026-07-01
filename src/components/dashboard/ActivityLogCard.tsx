import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Activity, FileText, Trash2, Pencil, PlusCircle, DollarSign, Share2 } from 'lucide-react';

const ICONS: Record<string, any> = {
  created: PlusCircle, updated: Pencil, deleted: Trash2, paid: DollarSign, shared: Share2, restored: FileText,
};

const ACTION_LABEL: Record<string, string> = {
  created: 'Créé', updated: 'Modifié', deleted: 'Supprimé', paid: 'Payé', shared: 'Partagé', restored: 'Restauré',
};

const ENTITY_LABEL: Record<string, string> = {
  invoice: 'Facture', expense: 'Dépense', debt: 'Dette', template: 'Modèle', client: 'Client', stock: 'Stock', team: 'Équipe', payment: 'Paiement',
};

export default function ActivityLogCard() {
  const { user } = useOfflineAuth();
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    if (!user?.id || user?.isOffline) return;
    (async () => {
      const { data } = await (supabase.from('activity_log' as any) as any)
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);
      setItems(data || []);
    })();
  }, [user?.id, user?.isOffline]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Activity className="w-4 h-4 text-primary" /> Activité récente
        </CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-xs text-muted-foreground">Aucune activité pour le moment.</p>
        ) : (
          <ul className="space-y-2">
            {items.map((it) => {
              const Icon = ICONS[it.action] || FileText;
              return (
                <li key={it.id} className="flex items-start gap-2 text-sm">
                  <Icon className="w-3.5 h-3.5 mt-0.5 text-muted-foreground shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs">
                      <span className="font-medium">{ACTION_LABEL[it.action] || it.action}</span>{' '}
                      <span className="text-muted-foreground">{ENTITY_LABEL[it.entity_type] || it.entity_type}</span>
                      {it.entity_label && <span className="text-muted-foreground"> — {it.entity_label}</span>}
                    </p>
                    <p className="text-[10px] text-muted-foreground">{new Date(it.created_at).toLocaleString('fr-FR')}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}