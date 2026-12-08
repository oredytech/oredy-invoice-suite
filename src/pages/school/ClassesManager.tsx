import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useSchoolClasses } from '@/hooks/useClasses';
import { useSchoolYears } from '@/hooks/useSchoolYears';
import { useTeachers } from '@/hooks/useTeachers';
import { useEnrollments } from '@/hooks/useEnrollments';
import { useClients } from '@/hooks/useClients';
import { Plus, Users, Trash2, UserPlus } from 'lucide-react';

export default function ClassesManager() {
  const { schoolYears, activeYear } = useSchoolYears();
  const [selectedYear, setSelectedYear] = useState<string>('');
  const { classes, loading, create, remove } = useSchoolClasses(selectedYear || undefined);
  const { teachers } = useTeachers();
  const { clients } = useClients();
  const [open, setOpen] = useState(false);
  const [enrollOpen, setEnrollOpen] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [level, setLevel] = useState('');
  const [section, setSection] = useState('');
  const [maxCap, setMaxCap] = useState('50');
  const [teacherId, setTeacherId] = useState('');
  const [selectedStudent, setSelectedStudent] = useState('');

  useEffect(() => {
    if (activeYear) setSelectedYear(activeYear.id);
  }, [activeYear]);

  const { enrollments, enroll, unenroll, refetch: refetchEnrollments } = useEnrollments(undefined, selectedYear || undefined);

  useEffect(() => {
    if (selectedYear) refetchEnrollments();
  }, [selectedYear]);

  const handleCreate = async () => {
    if (!name || !selectedYear) return;
    await create({ school_year_id: selectedYear, name, level: level || null, section: section || null, max_capacity: parseInt(maxCap) || 50, teacher_id: teacherId || null });
    setName(''); setLevel(''); setSection(''); setMaxCap('50'); setTeacherId('');
    setOpen(false);
  };

  const handleEnroll = async (classId: string) => {
    if (!selectedStudent || !selectedYear) return;
    await enroll({ client_id: selectedStudent, class_id: classId, school_year_id: selectedYear, enrollment_date: new Date().toISOString().split('T')[0], status: 'active', notes: null });
    setSelectedStudent('');
    setEnrollOpen(null);
  };

  const getClassEnrollments = (classId: string) => enrollments.filter(e => e.class_id === classId);
  const getStudentName = (clientId: string) => clients.find(c => c.id === clientId)?.name || 'Inconnu';
  const getTeacherName = (id: string | null) => {
    if (!id) return null;
    const t = teachers.find(t => t.id === id);
    return t ? `${t.first_name} ${t.last_name}` : null;
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2"><EmojiIcon e="📚" className="h-7 w-7 text-primary" />Classes</h1>
          <p className="text-muted-foreground text-sm mt-1">Gérez les classes et les inscriptions</p>
        </div>
        <div className="flex gap-2 items-center">
          <Select value={selectedYear} onValueChange={setSelectedYear}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="Année scolaire" /></SelectTrigger>
            <SelectContent>{schoolYears.map(y => <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>)}</SelectContent>
          </Select>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button className="btn-facelect gap-2"><Plus className="w-4 h-4" /> Classe</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Nouvelle classe</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div><Label>Nom de la classe</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="6ème A" /></div>
                <div className="grid grid-cols-2 gap-4">
                  <div><Label>Niveau</Label><Input value={level} onChange={e => setLevel(e.target.value)} placeholder="6ème" /></div>
                  <div><Label>Section</Label><Input value={section} onChange={e => setSection(e.target.value)} placeholder="A" /></div>
                </div>
                <div><Label>Capacité max</Label><Input type="number" value={maxCap} onChange={e => setMaxCap(e.target.value)} /></div>
                <div>
                  <Label>Titulaire</Label>
                  <Select value={teacherId} onValueChange={setTeacherId}>
                    <SelectTrigger><SelectValue placeholder="Choisir un enseignant" /></SelectTrigger>
                    <SelectContent>{teachers.map(t => <SelectItem key={t.id} value={t.id}>{t.first_name} {t.last_name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <Button onClick={handleCreate} className="btn-facelect w-full">Créer</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div>
      ) : classes.length === 0 ? (
        <Card className="text-center py-12"><CardContent><Users className="w-16 h-16 mx-auto text-muted-foreground mb-4" /><h3 className="text-lg font-semibold mb-2">Aucune classe</h3><p className="text-muted-foreground text-sm">Sélectionnez une année scolaire et créez des classes.</p></CardContent></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map(cls => {
            const clsEnrollments = getClassEnrollments(cls.id);
            return (
              <Card key={cls.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">{cls.name}</CardTitle>
                    <Badge variant="outline">{clsEnrollments.length}/{cls.max_capacity}</Badge>
                  </div>
                  {cls.level && <p className="text-xs text-muted-foreground">Niveau: {cls.level} {cls.section && `- ${cls.section}`}</p>}
                  {getTeacherName(cls.teacher_id) && <p className="text-xs text-muted-foreground">Titulaire: {getTeacherName(cls.teacher_id)}</p>}
                </CardHeader>
                <CardContent className="space-y-3">
                  {clsEnrollments.length > 0 && (
                    <div className="space-y-1">
                      {clsEnrollments.slice(0, 5).map(e => (
                        <div key={e.id} className="flex items-center justify-between text-sm">
                          <span>{getStudentName(e.client_id)}</span>
                          <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => unenroll(e.id)}><Trash2 className="w-3 h-3" /></Button>
                        </div>
                      ))}
                      {clsEnrollments.length > 5 && <p className="text-xs text-muted-foreground">+{clsEnrollments.length - 5} autres</p>}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <Dialog open={enrollOpen === cls.id} onOpenChange={(o) => setEnrollOpen(o ? cls.id : null)}>
                      <DialogTrigger asChild>
                        <Button size="sm" variant="outline" className="gap-1 flex-1"><UserPlus className="w-3 h-3" /> Inscrire</Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader><DialogTitle>Inscrire un élève dans {cls.name}</DialogTitle></DialogHeader>
                        <div className="space-y-4">
                          <Select value={selectedStudent} onValueChange={setSelectedStudent}>
                            <SelectTrigger><SelectValue placeholder="Sélectionner un élève" /></SelectTrigger>
                            <SelectContent>{clients.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                          </Select>
                          <Button onClick={() => handleEnroll(cls.id)} className="btn-facelect w-full">Inscrire</Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                    <Button size="sm" variant="destructive" onClick={() => remove(cls.id)}><Trash2 className="w-3 h-3" /></Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
