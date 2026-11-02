import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Clock, CheckCircle2, AlertTriangle } from 'lucide-react';

interface Props {
  invoiceId?: string | null;
  className?: string;
}

const config: Record<string, { label: string; color: string; icon: any }> = {
  pending: { label: 'Mobile Money : en attente', color: 'bg-amber-500/20 text-amber-700', icon: Clock },
  submitted: { label: 'Mobile Money : en cours', color: 'bg-blue-500/20 text-blue-700', icon: Clock },
  completed: { label: 'Mobile Money : payé', color: 'bg-green-500/20 text-green-700', icon: CheckCircle2 },
  failed: { label: 'Mobile Money : échoué', color: 'bg-red-500/20 text-red-700', icon: AlertTriangle },
  cancelled: { label: 'Mobile Money : annulé', color: 'bg-red-500/20 text-red-700', icon: AlertTriangle },
};

export default function InvoiceShwaryStatus({ invoiceId, className }: Props) {
  const [row, setRow] = useState<{ status: string; failure_reason: string | null; amount: number; currency: string } | null>(null);

  useEffect(() => {
    if (!invoiceId) return;
    let cancelled = false;
    const fetchIt = async () => {
      const { data } = await supabase
        .from('payment_requests' as any)
        .select('status,failure_reason,amount,currency')
        .eq('invoice_id', invoiceId)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!cancelled && data) setRow(data as any);
    };
    fetchIt();
    const t = setInterval(fetchIt, 6000);
    return () => { cancelled = true; clearInterval(t); };
  }, [invoiceId]);

  if (!row) return null;
  const c = config[row.status] || config.pending;
  const Icon = c.icon;
  return (
    <div className={`flex flex-col gap-1 ${className || ''}`}>
      <Badge className={`${c.color} border-0 gap-1 w-fit`}>
        <Icon className="w-3 h-3" /> {c.label}
      </Badge>
      {row.failure_reason && (
        <p className="text-[11px] text-red-600">{row.failure_reason}</p>
      )}
    </div>
  );
}