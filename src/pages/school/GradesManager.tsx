import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useSchoolYears } from '@/hooks/useSchoolYears';
import { useSchoolClasses } from '@/hooks/useClasses';
import { useSubjects } from '@/hooks/useSubjects';
import { useEnrollments } from '@/hooks/useEnrollments';
import { useGrades } from '@/hooks/useGrades';
import { useClients } from '@/hooks/useClients';
import { Save, FileText } from 'lucide-react';

const PERIODS = ['1er Trimestre', '2ème Trimestre', '3ème Trimestre', 'Examen Final'];

export default function GradesManager() {
  const { activeYear, schoolYears } = useSchoolYears();
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedPeriod, setSelectedPeriod] = useState(PERIODS[0]);
  const { classes } = useSchoolClasses(selectedYear || undefined);
  const { subjects } = useSubjects();
  const { enrollments, refetch: refetchEnrollments } = useEnrollments(selectedClass || undefined, selectedYear || undefined);
  const { grades, fetch: fetchGrades, bulkSave } = useGrades(selectedClass || undefined, selectedPeriod, selectedYear || undefined);
  const { clients } = useClients();

  const [localGrades, setLocalGrades] = useState<Record<string, Record<string, string>>>({});

  useEffect(() => { if (activeYear) setSelectedYear(activeYear.id); }, [activeYear]);
  useEffect(() => { if (selectedClass && selectedYear) { refetchEnrollments(); fetchGrades(); } }, [selectedClass, selectedYear, selectedPeriod]);

  useEffect(() => {
    const map: Record<string, Record<string, string>> = {};
    grades.forEach(g => {
      if (!map[g.student_id]) map[g.student_id] = {};
      map[g.student_id][g.subject_id] = g.grade !== null ? String(g.grade) : '';
    });
    setLocalGrades(map);
  }, [grades]);

  const getStudentName = (id: string) => clients.find(c => c.id === id)?.name || 'Inconnu';

  const handleGradeChange = (studentId: string, subjectId: string, value: string) => {
    setLocalGrades(prev => ({
      ...prev,
      [studentId]: { ...(prev[studentId] || {}), [subjectId]: value }
    }));
  };

  const handleSave = async () => {
    if (!selectedClass || !selectedYear) return;
    const gradesList = enrollments.flatMap(e =>
      subjects.map(s => ({
        student_id: e.client_id,
        subject_id: s.id,
        class_id: selectedClass,
        school_year_id: selectedYear,
        period: selectedPeriod,
        grade: localGrades[e.client_id]?.[s.id] ? parseFloat(localGrades[e.client_id][s.id]) : null,
        max_grade: 20,
        comment: null,
      }))
    ).filter(g => g.grade !== null);
    await bulkSave(gradesList);
  };

  const calculateAverage = (studentId: string) => {
    let totalWeighted = 0, totalCoeff = 0;
    subjects.forEach(s => {
      const val = parseFloat(localGrades[studentId]?.[s.id] || '');
      if (!isNaN(val)) { totalWeighted += val * s.coefficient; totalCoeff += s.coefficient; }
    });
    return totalCoeff > 0 ? (totalWeighted / totalCoeff).toFixed(2) : '-';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2"><EmojiIcon e="📝" className="h-7 w-7 text-primary" />Notes & Bulletins</h1>
          <p className="text-muted-foreground text-sm mt-1">Saisissez les notes des élèves par matière</p>
        </div>
        <Button onClick={handleSave} className="btn-facelect gap-2"><Save className="w-4 h-4" /> Enregistrer</Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <Select value={selectedYear} onValueChange={setSelectedYear}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Année" /></SelectTrigger>
          <SelectContent>{schoolYears.map(y => <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={selectedClass} onValueChange={setSelectedClass}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Classe" /></SelectTrigger>
          <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
          <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
          <SelectContent>{PERIODS.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      {!selectedClass ? (
        <Card className="text-center py-12"><CardContent><FileText className="w-16 h-16 mx-auto text-muted-foreground mb-4" /><h3 className="text-lg font-semibold">Sélectionnez une classe</h3></CardContent></Card>
      ) : enrollments.length === 0 ? (
        <Card className="text-center py-12"><CardContent><p className="text-muted-foreground">Aucun élève inscrit dans cette classe</p></CardContent></Card>
      ) : (
        <Card className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 bg-background z-10 min-w-[150px]">Élève</TableHead>
                {subjects.map(s => (
                  <TableHead key={s.id} className="text-center min-w-[80px]">
                    <div className="text-xs">{s.name}</div>
                    <div className="text-[10px] text-muted-foreground">Coeff: {s.coefficient}</div>
                  </TableHead>
                ))}
                <TableHead className="text-center font-bold">Moyenne</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {enrollments.map(e => (
                <TableRow key={e.id}>
                  <TableCell className="sticky left-0 bg-background z-10 font-medium">{getStudentName(e.client_id)}</TableCell>
                  {subjects.map(s => (
                    <TableCell key={s.id} className="p-1">
                      <Input
                        type="number"
                        min="0"
                        max="20"
                        step="0.5"
                        className="w-16 h-8 text-center text-sm mx-auto"
                        value={localGrades[e.client_id]?.[s.id] || ''}
                        onChange={ev => handleGradeChange(e.client_id, s.id, ev.target.value)}
                      />
                    </TableCell>
                  ))}
                  <TableCell className="text-center font-bold">{calculateAverage(e.client_id)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
