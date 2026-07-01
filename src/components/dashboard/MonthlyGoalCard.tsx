import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Target, Pencil } from 'lucide-react';
import { useMonthlyGoal } from '@/hooks/useMonthlyGoal';
import { toast } from 'sonner';

interface Props { currentRevenue: number; currentProfit: number; currency: string; }

export default function MonthlyGoalCard({ currentRevenue, currentProfit, currency }: Props) {
  const { goal, save } = useMonthlyGoal();
  const [open, setOpen] = useState(false);
  const [rev, setRev] = useState('0');
  const [pro, setPro] = useState('0');

  useEffect(() => {
    if (goal) { setRev(String(goal.revenue_target || 0)); setPro(String(goal.profit_target || 0)); }
  }, [goal]);

  const revPct = goal?.revenue_target ? Math.min(100, (currentRevenue / goal.revenue_target) * 100) : 0;
  const proPct = goal?.profit_target ? Math.min(100, (currentProfit / goal.profit_target) * 100) : 0;

  const handleSave = async () => {
    await save(Number(rev) || 0, Number(pro) || 0, currency);
    toast.success('Objectif mis à jour');
    setOpen(false);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Target className="w-4 h-4 text-primary" /> Objectif du mois
        </CardTitle>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="ghost" size="sm"><Pencil className="w-3.5 h-3.5" /></Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Définir l'objectif du mois</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1"><Label>Chiffre d'affaires cible ({currency})</Label><Input type="number" value={rev} onChange={(e) => setRev(e.target.value)} /></div>
              <div className="space-y-1"><Label>Bénéfice cible ({currency})</Label><Input type="number" value={pro} onChange={(e) => setPro(e.target.value)} /></div>
            </div>
            <DialogFooter><Button onClick={handleSave}>Enregistrer</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <div className="flex justify-between text-xs mb-1"><span className="text-muted-foreground">Revenus</span><span className="font-semibold">{revPct.toFixed(0)}%</span></div>
          <Progress value={revPct} className="h-2" />
          <p className="text-[11px] text-muted-foreground mt-1 break-all">{currentRevenue.toLocaleString()} / {(goal?.revenue_target || 0).toLocaleString()} {currency}</p>
        </div>
        <div>
          <div className="flex justify-between text-xs mb-1"><span className="text-muted-foreground">Bénéfice</span><span className="font-semibold">{proPct.toFixed(0)}%</span></div>
          <Progress value={proPct} className="h-2" />
          <p className="text-[11px] text-muted-foreground mt-1 break-all">{currentProfit.toLocaleString()} / {(goal?.profit_target || 0).toLocaleString()} {currency}</p>
        </div>
      </CardContent>
    </Card>
  );
}