import { PhoneInput } from '@/components/common/PhoneInput';
import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useStudents, Student } from '@/hooks/useStudents';
import { useSchoolClasses } from '@/hooks/useClasses';
import { useSchoolYears } from '@/hooks/useSchoolYears';
import { Plus, Search, User, Phone, Mail, Eye, Trash2, Edit, GraduationCap } from 'lucide-react';

export default function StudentsManager() {
  const { schoolYears, activeYear } = useSchoolYears();
  const [selectedYear, setSelectedYear] = useState(activeYear?.id || '');
  const { classes } = useSchoolClasses(selectedYear || undefined);
  const { students, loading, create, update, remove } = useStudents(undefined, selectedYear || undefined);
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('all');
  const [addOpen, setAddOpen] = useState(false);
  const [detailStudent, setDetailStudent] = useState<Student | null>(null);

  // New student form
  const [form, setForm] = useState({
    first_name: '', last_name: '', date_of_birth: '', gender: '',
    address: '', city: '', previous_school: '', health_info: '',
    parent_name: '', parent_phone: '', parent_email: '',
    parent_address: '', parent_profession: '', parent_relationship: 'parent',
    class_id: '', notes: '',
  });

  const resetForm = () => setForm({
    first_name: '', last_name: '', date_of_birth: '', gender: '',
    address: '', city: '', previous_school: '', health_info: '',
    parent_name: '', parent_phone: '', parent_email: '',
    parent_address: '', parent_profession: '', parent_relationship: 'parent',
    class_id: '', notes: '',
  });

  // Set selectedYear when activeYear loads
  useMemo(() => {
    if (activeYear && !selectedYear) setSelectedYear(activeYear.id);
  }, [activeYear]);

  const filtered = useMemo(() => {
    let list = students;
    if (filterClass !== 'all') list = list.filter(s => s.class_id === filterClass);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(s =>
        s.first_name.toLowerCase().includes(q) ||
        s.last_name.toLowerCase().includes(q) ||
        s.matricule.toLowerCase().includes(q) ||
        s.parent_name.toLowerCase().includes(q)
      );
    }
    return list.sort((a, b) => a.last_name.localeCompare(b.last_name));
  }, [students, filterClass, search]);

  // Group by class
  const groupedByClass = useMemo(() => {
    const groups: Record<string, Student[]> = {};
    filtered.forEach(s => {
      const key = s.class_id || 'non-affecté';
      if (!groups[key]) groups[key] = [];
      groups[key].push(s);
    });
    return groups;
  }, [filtered]);

  const getClassName = (id: string) => classes.find(c => c.id === id)?.name || 'Non affecté';

  const handleCreate = async () => {
    if (!form.first_name || !form.last_name || !form.parent_name) return;
    await create({
      first_name: form.first_name,
      last_name: form.last_name,
      date_of_birth: form.date_of_birth || null,
      gender: form.gender || null,
      photo_url: null,
      address: form.address || null,
      city: form.city || null,
      previous_school: form.previous_school || null,
      health_info: form.health_info || null,
      parent_name: form.parent_name,
      parent_phone: form.parent_phone || null,
      parent_email: form.parent_email || null,
      parent_address: form.parent_address || null,
      parent_profession: form.parent_profession || null,
      parent_relationship: form.parent_relationship || 'parent',
      class_id: form.class_id || null,
      school_year_id: selectedYear || null,
      enrollment_date: new Date().toISOString().split('T')[0],
      status: 'active',
      notes: form.notes || null,
    });
    resetForm();
    setAddOpen(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2"><EmojiIcon e="🎓" className="h-7 w-7 text-primary" />Élèves</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {filtered.length} élève{filtered.length > 1 ? 's' : ''} inscrit{filtered.length > 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Select value={selectedYear} onValueChange={setSelectedYear}>
            <SelectTrigger className="w-[160px]"><SelectValue placeholder="Année" /></SelectTrigger>
            <SelectContent>{schoolYears.map(y => <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>)}</SelectContent>
          </Select>
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button className="btn-facelect gap-2"><Plus className="w-4 h-4" /> Inscrire un élève</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader><DialogTitle>Inscription manuelle d'un élève</DialogTitle></DialogHeader>
              <Tabs defaultValue="student" className="mt-2">
                <TabsList className="grid grid-cols-3 w-full">
                  <TabsTrigger value="student">Élève</TabsTrigger>
                  <TabsTrigger value="parent">Parent/Tuteur</TabsTrigger>
                  <TabsTrigger value="school">Scolarité</TabsTrigger>
                </TabsList>
                <TabsContent value="student" className="space-y-3 mt-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Nom *</Label><Input value={form.last_name} onChange={e => setForm({...form, last_name: e.target.value})} placeholder="Nom de famille" /></div>
                    <div><Label>Prénom *</Label><Input value={form.first_name} onChange={e => setForm({...form, first_name: e.target.value})} placeholder="Prénom" /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Date de naissance</Label><Input type="date" value={form.date_of_birth} onChange={e => setForm({...form, date_of_birth: e.target.value})} /></div>
                    <div><Label>Genre</Label>
                      <Select value={form.gender} onValueChange={v => setForm({...form, gender: v})}>
                        <SelectTrigger><SelectValue placeholder="Genre" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="M">Masculin</SelectItem>
                          <SelectItem value="F">Féminin</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div><Label>Adresse</Label><Input value={form.address} onChange={e => setForm({...form, address: e.target.value})} placeholder="Adresse" /></div>
                  <div><Label>Ville</Label><Input value={form.city} onChange={e => setForm({...form, city: e.target.value})} placeholder="Ville" /></div>
                  <div><Label>École précédente</Label><Input value={form.previous_school} onChange={e => setForm({...form, previous_school: e.target.value})} placeholder="Provenance" /></div>
                  <div><Label>Infos santé</Label><Input value={form.health_info} onChange={e => setForm({...form, health_info: e.target.value})} placeholder="Allergies, maladies..." /></div>
                </TabsContent>
                <TabsContent value="parent" className="space-y-3 mt-3">
                  <div><Label>Nom du parent/tuteur *</Label><Input value={form.parent_name} onChange={e => setForm({...form, parent_name: e.target.value})} placeholder="Nom complet" /></div>
                  <div><Label>Lien de parenté</Label>
                    <Select value={form.parent_relationship} onValueChange={v => setForm({...form, parent_relationship: v})}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="parent">Parent</SelectItem>
                        <SelectItem value="père">Père</SelectItem>
                        <SelectItem value="mère">Mère</SelectItem>
                        <SelectItem value="tuteur">Tuteur</SelectItem>
                        <SelectItem value="autre">Autre</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div><Label>Téléphone</Label><PhoneInput value={form.parent_phone} onValueChange={v => setForm({...form, parent_phone: v})} placeholder="+243..." /></div>
                  <div><Label>Email</Label><Input type="email" value={form.parent_email} onChange={e => setForm({...form, parent_email: e.target.value})} placeholder="email@parent.com" /></div>
                  <div><Label>Adresse du parent</Label><Input value={form.parent_address} onChange={e => setForm({...form, parent_address: e.target.value})} placeholder="Adresse" /></div>
                  <div><Label>Profession</Label><Input value={form.parent_profession} onChange={e => setForm({...form, parent_profession: e.target.value})} placeholder="Profession" /></div>
                </TabsContent>
                <TabsContent value="school" className="space-y-3 mt-3">
                  <div><Label>Classe</Label>
                    <Select value={form.class_id} onValueChange={v => setForm({...form, class_id: v})}>
                      <SelectTrigger><SelectValue placeholder="Choisir une classe" /></SelectTrigger>
                      <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div><Label>Notes</Label><Input value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} placeholder="Remarques..." /></div>
                </TabsContent>
              </Tabs>
              <Button onClick={handleCreate} className="btn-facelect w-full mt-4">Inscrire l'élève</Button>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Search and filter */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher par nom, matricule..." className="pl-10" />
        </div>
        <Select value={filterClass} onValueChange={setFilterClass}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Toutes les classes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les classes</SelectItem>
            {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div>
      ) : filtered.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <GraduationCap className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Aucun élève trouvé</h3>
            <p className="text-muted-foreground text-sm">Inscrivez des élèves manuellement ou via le formulaire d'inscription en ligne.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedByClass).map(([classId, classStudents]) => (
            <Card key={classId}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-primary" />
                    {getClassName(classId)}
                  </CardTitle>
                  <Badge variant="secondary">{classStudents.length} élève{classStudents.length > 1 ? 's' : ''}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="divide-y">
                  {classStudents.map(student => (
                    <div key={student.id} className="flex items-center justify-between py-3 gap-3">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <User className="w-5 h-5 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm">{student.last_name} {student.first_name}</span>
                            <Badge variant="outline" className="text-[10px] font-mono">{student.matricule}</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground truncate">Parent: {student.parent_name}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setDetailStudent(student)}>
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => remove(student.id)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Student Detail Dialog */}
      <Dialog open={!!detailStudent} onOpenChange={() => setDetailStudent(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <User className="w-5 h-5" />
              {detailStudent?.last_name} {detailStudent?.first_name}
            </DialogTitle>
          </DialogHeader>
          {detailStudent && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-muted-foreground">Matricule:</span><p className="font-mono font-semibold">{detailStudent.matricule}</p></div>
                <div><span className="text-muted-foreground">Classe:</span><p>{getClassName(detailStudent.class_id || '')}</p></div>
                <div><span className="text-muted-foreground">Date de naissance:</span><p>{detailStudent.date_of_birth || '—'}</p></div>
                <div><span className="text-muted-foreground">Genre:</span><p>{detailStudent.gender === 'M' ? 'Masculin' : detailStudent.gender === 'F' ? 'Féminin' : '—'}</p></div>
                <div><span className="text-muted-foreground">Adresse:</span><p>{detailStudent.address || '—'}</p></div>
                <div><span className="text-muted-foreground">Ville:</span><p>{detailStudent.city || '—'}</p></div>
                <div><span className="text-muted-foreground">École précédente:</span><p>{detailStudent.previous_school || '—'}</p></div>
                <div><span className="text-muted-foreground">Infos santé:</span><p>{detailStudent.health_info || '—'}</p></div>
              </div>
              <div className="border-t pt-3">
                <h4 className="font-semibold text-sm mb-2 flex items-center gap-2"><User className="w-4 h-4" /> Parent / Tuteur</h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><span className="text-muted-foreground">Nom:</span><p className="font-medium">{detailStudent.parent_name}</p></div>
                  <div><span className="text-muted-foreground">Lien:</span><p>{detailStudent.parent_relationship || '—'}</p></div>
                  <div className="flex items-center gap-1"><Phone className="w-3 h-3 text-muted-foreground" /><p>{detailStudent.parent_phone || '—'}</p></div>
                  <div className="flex items-center gap-1"><Mail className="w-3 h-3 text-muted-foreground" /><p>{detailStudent.parent_email || '—'}</p></div>
                  <div><span className="text-muted-foreground">Adresse:</span><p>{detailStudent.parent_address || '—'}</p></div>
                  <div><span className="text-muted-foreground">Profession:</span><p>{detailStudent.parent_profession || '—'}</p></div>
                </div>
              </div>
              <div className="border-t pt-3 text-xs text-muted-foreground">
                Inscrit le {new Date(detailStudent.enrollment_date).toLocaleDateString('fr-FR')} · Statut: {detailStudent.status}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
