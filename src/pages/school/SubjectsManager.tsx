import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useSubjects } from '@/hooks/useSubjects';
import { Plus, Trash2, BookOpen, Pencil } from 'lucide-react';

export default function SubjectsManager() {
  const { subjects, loading, create, update, remove } = useSubjects();
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [coefficient, setCoefficient] = useState('1');
  const [category, setCategory] = useState('');

  const handleSave = async () => {
    if (!name) return;
    if (editId) {
      await update(editId, { name, coefficient: parseFloat(coefficient), category: category || null });
      setEditId(null);
    } else {
      await create({ name, coefficient: parseFloat(coefficient), category: category || null, is_active: true });
    }
    setName(''); setCoefficient('1'); setCategory(''); setOpen(false);
  };

  const startEdit = (s: any) => {
    setEditId(s.id); setName(s.name); setCoefficient(String(s.coefficient)); setCategory(s.category || '');
    setOpen(true);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2"><EmojiIcon e="📖" className="h-7 w-7 text-primary" />Matières</h1>
          <p className="text-muted-foreground text-sm mt-1">Gérez les matières scolaires et leurs coefficients</p>
        </div>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setEditId(null); setName(''); setCoefficient('1'); setCategory(''); } }}>
          <DialogTrigger asChild><Button className="btn-facelect gap-2"><Plus className="w-4 h-4" /> Matière</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{editId ? 'Modifier' : 'Nouvelle'} matière</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div><Label>Nom</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="Mathématiques" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><Label>Coefficient</Label><Input type="number" step="0.5" value={coefficient} onChange={e => setCoefficient(e.target.value)} /></div>
                <div><Label>Catégorie</Label><Input value={category} onChange={e => setCategory(e.target.value)} placeholder="Sciences" /></div>
              </div>
              <Button onClick={handleSave} className="btn-facelect w-full">{editId ? 'Modifier' : 'Créer'}</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div>
      ) : subjects.length === 0 ? (
        <Card className="text-center py-12"><CardContent><BookOpen className="w-16 h-16 mx-auto text-muted-foreground mb-4" /><h3 className="text-lg font-semibold">Aucune matière</h3></CardContent></Card>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Matière</TableHead>
                <TableHead className="text-center">Coefficient</TableHead>
                <TableHead>Catégorie</TableHead>
                <TableHead className="w-[100px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subjects.map(s => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell className="text-center">{s.coefficient}</TableCell>
                  <TableCell>{s.category || '-'}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" onClick={() => startEdit(s)}><Pencil className="w-4 h-4" /></Button>
                      <Button size="icon" variant="ghost" onClick={() => remove(s.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
