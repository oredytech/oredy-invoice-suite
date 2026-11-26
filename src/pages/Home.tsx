import { useEffect, useMemo, useState } from 'react';
import { isRealInvoice, needsPayment, collectedAmount } from '@/lib/moneyTotals';
import { amountDue } from '@/lib/invoiceAdvance';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle, BellRing, Target, ArrowUpRight, FilePlus, FileText, Users,
  Receipt, CreditCard, BarChart3, Settings as SettingsIcon, ShieldCheck, Eye,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { useOfflineInvoices } from '@/hooks/useOfflineInvoices';
import { useExpenses } from '@/hooks/useExpenses';
import { useMonthlyGoal } from '@/hooks/useMonthlyGoal';
import { useTeamMembers } from '@/hooks/useTeamMembers';
import { usePermissions } from '@/hooks/usePermissions';
import { useCurrencyConverter } from '@/hooks/useCurrencyConverter';
import { useGlobalCurrency } from '@/hooks/useGlobalCurrency';

type Role = 'owner' | 'admin' | 'manager' | 'viewer';

const ROLE_META: Record<Role, { label: string; icon: typeof ShieldCheck; description: string }> = {
  owner: { label: 'Propriétaire', icon: ShieldCheck, description: 'Vue complète de votre activité' },
  admin: { label: 'Administrateur', icon: ShieldCheck, description: 'Gestion complète déléguée' },
  manager: { label: 'Gestionnaire', icon: FileText, description: 'Suivi commercial et facturation' },
  viewer: { label: 'Lecture seule', icon: Eye, description: 'Consultation des documents' },
};

export default function Home() {
  const { user } = useOfflineAuth();
  const { invoices, loading } = useOfflineInvoices();
  const { expenses } = useExpenses();
  const { goal } = useMonthlyGoal();
  const { myMemberships } = useTeamMembers();
  const { canAccess } = usePermissions();
  const { convert } = useCurrencyConverter();
  const { primaryCurrency } = useGlobalCurrency();

  const [reminderCfg, setReminderCfg] = useState({ enabled: false, threshold: 7, repeat: 7 });
  const [lastReminderAt, setLastReminderAt] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id || user?.isOffline) return;
    (async () => {
      const { data } = await supabase
        .from('profiles')
        .select('auto_reminders_enabled, reminder_days_threshold, reminder_repeat_days')
        .eq('user_id', user.id)
        .maybeSingle();
      if (data) {
        setReminderCfg({
          enabled: !!(data as any).auto_reminders_enabled,
          threshold: (data as any).reminder_days_threshold || 7,
          repeat: (data as any).reminder_repeat_days || 7,
        });
      }
      const { data: log } = await (supabase.from('payment_reminders_log' as any) as any)
        .select('sent_at')
        .eq('user_id', user.id)
        .eq('status', 'sent')
        .order('sent_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (log?.sent_at) setLastReminderAt(log.sent_at);
    })();
  }, [user?.id, user?.isOffline]);

  const role: Role = useMemo(() => {
    if (myMemberships.length === 0) return 'owner';
    const r = (myMemberships[0]?.role || 'viewer').toLowerCase();
    if (r === 'admin' || r === 'owner') return 'admin';
    if (r === 'manager' || r === 'editor') return 'manager';
    return 'viewer';
  }, [myMemberships]);

  const roleMeta = ROLE_META[role];
  const RoleIcon = roleMeta.icon;

  const money = (v: number) =>
    `${v.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} ${primaryCurrency}`;

  const unpaid = useMemo(
    () => invoices.filter(needsPayment),
    [invoices],
  );

  const unpaidTotal = useMemo(
    () => unpaid.reduce((s, i) => s + convert(amountDue(i), i.currency as any, primaryCurrency as any), 0),
    [unpaid, convert, primaryCurrency],
  );

  const oldestUnpaid = useMemo(
    () => [...unpaid].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())[0] || null,
    [unpaid],
  );

  const nextReminder = useMemo(() => {
    if (!oldestUnpaid) return null;
    const base = lastReminderAt
      ? new Date(new Date(lastReminderAt).getTime() + reminderCfg.repeat * 86400000)
      : new Date(new Date(oldestUnpaid.date).getTime() + reminderCfg.threshold * 86400000);
    const days = Math.ceil((base.getTime() - Date.now()) / 86400000);
    return { date: base, days, invoice: oldestUnpaid };
  }, [oldestUnpaid, lastReminderAt, reminderCfg]);

  const { revenueDone, profitDone } = useMemo(() => {
    const now = new Date();
    const inMonth = (d: string) => {
      const x = new Date(d);
      return x.getMonth() === now.getMonth() && x.getFullYear() === now.getFullYear();
    };
    const revenue = invoices
      .filter((i) => inMonth(i.date))
      .reduce((s, i) => s + convert(collectedAmount(i), i.currency as any, primaryCurrency as any), 0);
    const spent = expenses
      .filter((e) => inMonth(e.expenseDate))
      .reduce((s, e) => s + convert(e.amount, e.currency as any, primaryCurrency as any), 0);
    return { revenueDone: revenue, profitDone: revenue - spent };
  }, [invoices, expenses, convert, primaryCurrency]);

  const revenueTarget = goal?.revenue_target || 0;
  const profitTarget = goal?.profit_target || 0;
  const pct = (done: number, target: number) =>
    target > 0 ? Math.min(100, Math.round((done / target) * 100)) : 0;

  const shortcutGroups = useMemo(() => {
    const groups: { label: string; items: { to: string; label: string; icon: typeof FileText }[] }[] = [];
    if (role === 'viewer') {
      groups.push({
        label: 'Consultation',
        items: [
          { to: '/history', label: 'Historique', icon: FileText },
          { to: '/dashboard', label: 'Tableau de bord', icon: BarChart3 },
        ],
      });
      return groups;
    }
    const commercial = [
      { to: '/create', label: 'Nouveau document', icon: FilePlus },
      { to: '/history', label: 'Historique', icon: FileText },
      ...(canAccess('clients') ? [{ to: '/clients', label: 'Clients', icon: Users }] : []),
    ];
    groups.push({ label: 'Commercial', items: commercial });

    const finances = [
      ...(canAccess('debts') ? [{ to: '/debts', label: 'Dettes', icon: CreditCard }] : []),
      { to: '/expenses', label: 'Dépenses', icon: Receipt },
      ...(canAccess('reports') ? [{ to: '/reports', label: 'Rapports', icon: BarChart3 }] : []),
    ];
    if (finances.length) groups.push({ label: 'Finances', items: finances });

    if (role === 'owner' || role === 'admin') {
      groups.push({
        label: 'Administration',
        items: [
          { to: '/team', label: 'Équipe', icon: Users },
          { to: '/settings', label: 'Paramètres', icon: SettingsIcon },
        ],
      });
    }
    return groups;
  }, [role, canAccess]);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold sm:text-2xl">Accueil</h1>
          <p className="text-sm text-muted-foreground">{roleMeta.description}</p>
        </div>
        <Badge variant="secondary" className="w-fit gap-1.5 rounded-xl px-3 py-1.5">
          <RoleIcon className="h-3.5 w-3.5" /> {roleMeta.label}
        </Badge>
      </div>

      {/* Résumé */}
      <div className="grid gap-3 sm:gap-4 md:grid-cols-3">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="h-full rounded-xl border-0 shadow-lg">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <AlertCircle className="h-4 w-4 text-amber-500" /> Factures impayées
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-lg sm:text-2xl font-bold break-all leading-tight">{money(unpaidTotal)}</p>
              <p className="text-xs text-muted-foreground">
                {loading ? 'Chargement…' : `${unpaid.length} document(s) en attente de règlement`}
              </p>
              <div className="space-y-1 pt-1">
                {unpaid.slice(0, 3).map((i) => (
                  <Link
                    key={i.id}
                    to={`/edit/${i.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-muted/50 px-2 py-1.5 text-xs hover:bg-muted"
                  >
                    <span className="truncate">{i.invoiceNumber} · {i.clientName}</span>
                    <span className="shrink-0 font-medium">{i.total.toLocaleString('fr-FR')} {i.currency}</span>
                  </Link>
                ))}
              </div>
              <Button asChild variant="ghost" size="sm" className="mt-1 h-8 px-2 text-xs">
                <Link to="/history">Voir tout <ArrowUpRight className="ml-1 h-3 w-3" /></Link>
              </Button>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <Card className="h-full rounded-xl border-0 shadow-lg">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <BellRing className="h-4 w-4 text-sky-500" /> Prochain rappel
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {!reminderCfg.enabled && (
                <Badge variant="outline" className="rounded-lg text-[10px]">Rappels automatiques désactivés</Badge>
              )}
              {nextReminder ? (
                <>
                  <p className="text-lg sm:text-2xl font-bold break-all leading-tight">
                    {nextReminder.days <= 0 ? "Aujourd'hui" : `Dans ${nextReminder.days} j`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {nextReminder.date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} ·{' '}
                    facture {nextReminder.invoice.invoiceNumber}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Seuil : {reminderCfg.threshold} j · relance tous les {reminderCfg.repeat} j
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Aucun rappel prévu — tout est réglé.</p>
              )}
              {(role === 'owner' || role === 'admin') && (
                <Button asChild variant="ghost" size="sm" className="mt-1 h-8 px-2 text-xs">
                  <Link to="/settings">Configurer <ArrowUpRight className="ml-1 h-3 w-3" /></Link>
                </Button>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card className="h-full rounded-xl border-0 shadow-lg">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Target className="h-4 w-4 text-emerald-500" /> Objectifs du mois
              </CardTitle>
              <CardDescription className="text-xs">
                {new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">Chiffre d'affaires</span>
                  <span className="shrink-0 font-medium">{pct(revenueDone, revenueTarget)}%</span>
                </div>
                <Progress value={pct(revenueDone, revenueTarget)} className="h-2" />
                <p className="truncate text-[11px] text-muted-foreground">
                  {money(revenueDone)} / {money(revenueTarget)}
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">Bénéfice net</span>
                  <span className="shrink-0 font-medium">{pct(profitDone, profitTarget)}%</span>
                </div>
                <Progress value={pct(profitDone, profitTarget)} className="h-2" />
                <p className="truncate text-[11px] text-muted-foreground">
                  {money(profitDone)} / {money(profitTarget)}
                </p>
              </div>
              {(role === 'owner' || role === 'admin') && (
                <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-xs">
                  <Link to="/dashboard">Ajuster les objectifs <ArrowUpRight className="ml-1 h-3 w-3" /></Link>
                </Button>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Raccourcis par rôle */}
      <div className="grid gap-3 sm:gap-4 md:grid-cols-3">
        {shortcutGroups.map((g) => (
          <Card key={g.label} className="rounded-xl border-0 shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">{g.label}</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2">
              {g.items.map((it) => {
                const Icon = it.icon;
                return (
                  <Button key={it.to} asChild variant="outline" size="sm" className="h-auto justify-start gap-2 rounded-lg py-2 text-xs">
                    <Link to={it.to}>
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{it.label}</span>
                    </Link>
                  </Button>
                );
              })}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
