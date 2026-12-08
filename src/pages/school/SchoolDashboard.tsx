import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { useSchoolYears } from '@/hooks/useSchoolYears';
import { CalendarDays, Plus, Star, Trash2, Pencil } from 'lucide-react';

export default function SchoolDashboard() {
  const { schoolYears, activeYear, loading, create, setActive, remove } = useSchoolYears();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const handleCreate = async () => {
    if (!name || !startDate || !endDate) return;
    await create({ name, start_date: startDate, end_date: endDate, is_active: schoolYears.length === 0 });
    setName(''); setStartDate(''); setEndDate('');
    setOpen(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2"><EmojiIcon e="🏫" className="h-7 w-7 text-primary" />Gestion Scolaire</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {activeYear ? `Année active : ${activeYear.name}` : 'Aucune année scolaire configurée'}
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="btn-facelect gap-2"><Plus className="w-4 h-4" /> Nouvelle année scolaire</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Nouvelle année scolaire</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div><Label>Nom</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="2025-2026" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><Label>Début</Label><Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} /></div>
                <div><Label>Fin</Label><Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} /></div>
              </div>
              <Button onClick={handleCreate} className="btn-facelect w-full">Créer</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div>
      ) : schoolYears.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <CalendarDays className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Aucune année scolaire</h3>
            <p className="text-muted-foreground text-sm">Créez votre première année scolaire pour commencer.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {schoolYears.map(y => (
            <Card key={y.id} className={`transition-all ${y.is_active ? 'ring-2 ring-primary shadow-lg' : ''}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <CalendarDays className="w-5 h-5 text-primary" />
                    {y.name}
                  </CardTitle>
                  {y.is_active && <Badge className="bg-primary">Active</Badge>}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Du {new Date(y.start_date).toLocaleDateString('fr-FR')} au {new Date(y.end_date).toLocaleDateString('fr-FR')}
                </p>
                <div className="flex gap-2">
                  {!y.is_active && (
                    <Button size="sm" variant="outline" onClick={() => setActive(y.id)} className="gap-1">
                      <Star className="w-3 h-3" /> Activer
                    </Button>
                  )}
                  <Button size="sm" variant="destructive" onClick={() => remove(y.id)} className="gap-1">
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
