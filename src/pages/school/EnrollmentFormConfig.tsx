import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { useEnrollmentFormConfig, useEnrollmentSubmissions } from '@/hooks/useEnrollmentForm';
import { useStudents } from '@/hooks/useStudents';
import { useSchoolClasses } from '@/hooks/useClasses';
import { useSchoolYears } from '@/hooks/useSchoolYears';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Link2, Copy, ExternalLink, CheckCircle2, XCircle, Clock, Eye, UserPlus } from 'lucide-react';
import { toast } from 'sonner';

const ALL_FIELDS = [
  { key: 'first_name', label: 'Prénom', required: true },
  { key: 'last_name', label: 'Nom', required: true },
  { key: 'date_of_birth', label: 'Date de naissance' },
  { key: 'gender', label: 'Genre' },
  { key: 'address', label: 'Adresse de l\'élève' },
  { key: 'city', label: 'Ville' },
  { key: 'previous_school', label: 'École précédente' },
  { key: 'health_info', label: 'Informations de santé' },
  { key: 'parent_name', label: 'Nom du parent/tuteur', required: true },
  { key: 'parent_phone', label: 'Téléphone du parent', required: true },
  { key: 'parent_email', label: 'Email du parent' },
  { key: 'parent_address', label: 'Adresse du parent' },
  { key: 'parent_profession', label: 'Profession du parent' },
  { key: 'parent_relationship', label: 'Lien de parenté' },
];

const DOCUMENT_OPTIONS = [
  'Photo d\'identité', 'Bulletin scolaire', 'Acte de naissance',
  'Certificat médical', 'Attestation de réussite', 'Carte d\'identité du parent',
];

export default function EnrollmentFormConfigPage() {
  const { config, loading, save } = useEnrollmentFormConfig();
  const { submissions, updateStatus } = useEnrollmentSubmissions();
  const { create: createStudent } = useStudents();
  const { classes } = useSchoolClasses();
  const { activeYear } = useSchoolYears();

  const [slug, setSlug] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [welcomeMsg, setWelcomeMsg] = useState('');
  const [conditions, setConditions] = useState('');
  const [isOpen, setIsOpen] = useState(true);
  const [selectedFields, setSelectedFields] = useState<string[]>(['first_name', 'last_name', 'parent_name', 'parent_phone']);
  const [selectedDocs, setSelectedDocs] = useState<string[]>([]);
  const [viewSubmission, setViewSubmission] = useState<any>(null);
  const [assignClass, setAssignClass] = useState('');

  useEffect(() => {
    if (config) {
      setSlug(config.school_slug);
      setSchoolName(config.school_name);
      setWelcomeMsg(config.welcome_message || '');
      setConditions(config.admission_conditions || '');
      setIsOpen(config.is_open);
      setSelectedFields(config.required_fields || []);
      setSelectedDocs(config.required_documents || []);
    }
  }, [config]);

  const handleSave = () => {
    if (!slug || !schoolName) { toast.error('Le slug et le nom sont requis'); return; }
    save({
      school_slug: slug.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
      school_name: schoolName,
      welcome_message: welcomeMsg || null,
      admission_conditions: conditions || null,
      is_open: isOpen,
      required_fields: selectedFields,
      required_documents: selectedDocs,
    });
  };

  const enrollmentUrl = config ? `${window.location.origin}/${config.school_slug}/inscription` : '';

  const copyLink = () => {
    navigator.clipboard.writeText(enrollmentUrl);
    toast.success('Lien copié !');
  };

  const handleAcceptSubmission = async (sub: any) => {
    if (!assignClass || !activeYear) { toast.error('Sélectionnez une classe'); return; }
    const d = sub.student_data;
    await createStudent({
      first_name: d.first_name || '',
      last_name: d.last_name || '',
      date_of_birth: d.date_of_birth || null,
      gender: d.gender || null,
      photo_url: null,
      address: d.address || null,
      city: d.city || null,
      previous_school: d.previous_school || null,
      health_info: d.health_info || null,
      parent_name: d.parent_name || '',
      parent_phone: d.parent_phone || null,
      parent_email: d.parent_email || null,
      parent_address: d.parent_address || null,
      parent_profession: d.parent_profession || null,
      parent_relationship: d.parent_relationship || 'parent',
      class_id: assignClass,
      school_year_id: activeYear.id,
      enrollment_date: new Date().toISOString().split('T')[0],
      status: 'active',
      notes: 'Inscription en ligne',
    });
    await updateStatus(sub.id, 'accepted');
    setViewSubmission(null);
    setAssignClass('');
  };

  const pendingSubs = submissions.filter(s => s.status === 'pending');

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2"><EmojiIcon e="📋" className="h-7 w-7 text-primary" />Formulaire d'inscription</h1>
        <p className="text-muted-foreground text-sm mt-1">Configurez le formulaire d'inscription en ligne de votre établissement</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Config */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Link2 className="w-5 h-5 text-primary" /> Configuration</CardTitle>
            <CardDescription>Personnalisez votre formulaire d'inscription</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div><Label>Nom de l'établissement *</Label><Input value={schoolName} onChange={e => setSchoolName(e.target.value)} placeholder="École Saint-Joseph" /></div>
            <div>
              <Label>Slug URL *</Label>
              <Input value={slug} onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} placeholder="ecole-saint-joseph" />
              <p className="text-xs text-muted-foreground mt-1">URL : /{slug}/inscription</p>
            </div>
            <div><Label>Message de bienvenue</Label><Textarea value={welcomeMsg} onChange={e => setWelcomeMsg(e.target.value)} placeholder="Bienvenue..." rows={3} /></div>
            <div><Label>Conditions d'admissibilité</Label><Textarea value={conditions} onChange={e => setConditions(e.target.value)} placeholder="L'élève doit..." rows={3} /></div>
            <div className="flex items-center justify-between">
              <Label>Inscriptions ouvertes</Label>
              <Switch checked={isOpen} onCheckedChange={setIsOpen} />
            </div>

            <div className="border-t pt-4">
              <Label className="mb-3 block font-semibold">Champs du formulaire</Label>
              <div className="grid grid-cols-2 gap-2">
                {ALL_FIELDS.map(f => (
                  <label key={f.key} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={selectedFields.includes(f.key)}
                      disabled={f.required}
                      onCheckedChange={(checked) => {
                        if (checked) setSelectedFields([...selectedFields, f.key]);
                        else setSelectedFields(selectedFields.filter(k => k !== f.key));
                      }}
                    />
                    {f.label} {f.required && <Badge variant="secondary" className="text-[9px]">requis</Badge>}
                  </label>
                ))}
              </div>
            </div>

            <div className="border-t pt-4">
              <Label className="mb-3 block font-semibold">Documents à fournir</Label>
              <div className="grid grid-cols-2 gap-2">
                {DOCUMENT_OPTIONS.map(doc => (
                  <label key={doc} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={selectedDocs.includes(doc)}
                      onCheckedChange={(checked) => {
                        if (checked) setSelectedDocs([...selectedDocs, doc]);
                        else setSelectedDocs(selectedDocs.filter(d => d !== doc));
                      }}
                    />
                    {doc}
                  </label>
                ))}
              </div>
            </div>

            <Button onClick={handleSave} className="btn-facelect w-full">Sauvegarder</Button>
          </CardContent>
        </Card>

        {/* Link + Submissions */}
        <div className="space-y-6">
          {config && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Lien d'inscription</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2 p-3 rounded-lg bg-muted">
                  <code className="text-xs flex-1 truncate">{enrollmentUrl}</code>
                  <Button size="sm" variant="outline" onClick={copyLink}><Copy className="w-4 h-4" /></Button>
                  <Button size="sm" variant="outline" asChild><a href={enrollmentUrl} target="_blank"><ExternalLink className="w-4 h-4" /></a></Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Partagez ce lien avec les parents ou intégrez-le sur votre site web.
                </p>
                <div className="p-3 rounded-lg border bg-muted/30">
                  <p className="text-xs font-medium mb-1">Code d'intégration :</p>
                  <code className="text-[10px] block bg-background p-2 rounded">{`<iframe src="${enrollmentUrl}" width="100%" height="800" frameborder="0"></iframe>`}</code>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserPlus className="w-5 h-5" />
                Demandes d'inscription ({pendingSubs.length} en attente)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {submissions.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">Aucune demande pour le moment</p>
              ) : (
                <div className="divide-y">
                  {submissions.map(sub => (
                    <div key={sub.id} className="flex items-center justify-between py-3">
                      <div>
                        <p className="font-medium text-sm">{sub.student_data.last_name} {sub.student_data.first_name}</p>
                        <p className="text-xs text-muted-foreground">{new Date(sub.created_at).toLocaleDateString('fr-FR')}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {sub.status === 'pending' && <Badge variant="outline" className="text-orange-500 border-orange-500"><Clock className="w-3 h-3 mr-1" /> En attente</Badge>}
                        {sub.status === 'accepted' && <Badge variant="outline" className="text-green-500 border-green-500"><CheckCircle2 className="w-3 h-3 mr-1" /> Accepté</Badge>}
                        {sub.status === 'rejected' && <Badge variant="outline" className="text-red-500 border-red-500"><XCircle className="w-3 h-3 mr-1" /> Refusé</Badge>}
                        <Button size="sm" variant="ghost" onClick={() => setViewSubmission(sub)}><Eye className="w-4 h-4" /></Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Submission detail */}
      <Dialog open={!!viewSubmission} onOpenChange={() => setViewSubmission(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Demande d'inscription</DialogTitle></DialogHeader>
          {viewSubmission && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                {Object.entries(viewSubmission.student_data).map(([key, val]) => (
                  <div key={key}>
                    <span className="text-muted-foreground text-xs">{ALL_FIELDS.find(f => f.key === key)?.label || key}</span>
                    <p className="font-medium">{String(val) || '—'}</p>
                  </div>
                ))}
              </div>
              {viewSubmission.status === 'pending' && (
                <div className="border-t pt-4 space-y-3">
                  <div>
                    <Label>Affecter à une classe</Label>
                    <Select value={assignClass} onValueChange={setAssignClass}>
                      <SelectTrigger><SelectValue placeholder="Choisir" /></SelectTrigger>
                      <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="flex gap-2">
                    <Button className="btn-facelect flex-1" onClick={() => handleAcceptSubmission(viewSubmission)}>
                      <CheckCircle2 className="w-4 h-4 mr-1" /> Accepter & Inscrire
                    </Button>
                    <Button variant="destructive" onClick={() => { updateStatus(viewSubmission.id, 'rejected'); setViewSubmission(null); }}>
                      <XCircle className="w-4 h-4 mr-1" /> Refuser
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
