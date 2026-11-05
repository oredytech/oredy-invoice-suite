import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getPublicFormConfig, submitPublicEnrollment, EnrollmentFormConfig } from '@/hooks/useEnrollmentForm';
import { CheckCircle2, GraduationCap, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const FIELD_LABELS: Record<string, string> = {
  first_name: 'Prénom de l\'élève',
  last_name: 'Nom de l\'élève',
  date_of_birth: 'Date de naissance',
  gender: 'Genre',
  address: 'Adresse de l\'élève',
  city: 'Ville',
  previous_school: 'École précédente',
  health_info: 'Informations de santé',
  parent_name: 'Nom du parent/tuteur',
  parent_phone: 'Téléphone du parent',
  parent_email: 'Email du parent',
  parent_address: 'Adresse du parent',
  parent_profession: 'Profession du parent',
  parent_relationship: 'Lien de parenté',
};

export default function PublicEnrollmentForm() {
  const { slug } = useParams<{ slug: string }>();
  const [config, setConfig] = useState<EnrollmentFormConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!slug) return;
    getPublicFormConfig(slug).then(({ config }) => {
      setConfig(config);
      setLoading(false);
    });
  }, [slug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;

    // Validate required
    const missing = config.required_fields.filter(f => !formData[f]?.trim());
    if (missing.length > 0) {
      toast.error(`Champs requis : ${missing.map(f => FIELD_LABELS[f] || f).join(', ')}`);
      return;
    }

    setSubmitting(true);
    const { error } = await submitPublicEnrollment(config.id, config.user_id, formData);
    setSubmitting(false);
    if (error) { toast.error('Erreur lors de la soumission'); console.error(error); }
    else setSubmitted(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <h1 className="sr-only">Formulaire d'inscription</h1>
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!config) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full text-center py-12">
          <CardContent>
            <GraduationCap className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
            <h1 className="text-xl font-bold mb-2">Formulaire introuvable</h1>
            <p className="text-muted-foreground">Les inscriptions ne sont pas ouvertes ou le lien est incorrect.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full text-center py-12">
          <CardContent>
            <CheckCircle2 className="w-16 h-16 mx-auto text-green-500 mb-4" />
            <h1 className="text-xl font-bold mb-2">Inscription envoyée !</h1>
            <p className="text-muted-foreground">Votre demande d'inscription a été soumise avec succès. L'établissement examinera votre dossier et vous contactera.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <GraduationCap className="w-8 h-8 text-primary" />
              </div>
            </div>
            <h1 className="text-2xl font-semibold leading-none break-words">
              {config.school_name}
              <span className="block mt-2 text-sm font-normal leading-normal text-muted-foreground">Formulaire d'inscription</span>
            </h1>
            {config.welcome_message && (
              <p className="text-sm text-muted-foreground mt-2">{config.welcome_message}</p>
            )}
          </CardHeader>
          <CardContent>
            {config.admission_conditions && (
              <div className="mb-6 p-4 rounded-lg bg-muted border">
                <h2 className="font-semibold text-sm mb-1">Conditions d'admissibilité</h2>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{config.admission_conditions}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="text-lg font-semibold">Informations d'inscription</h2>
              {config.required_fields.map(fieldKey => (
                <div key={fieldKey}>
                  <Label>{FIELD_LABELS[fieldKey] || fieldKey} {['first_name', 'last_name', 'parent_name', 'parent_phone'].includes(fieldKey) && '*'}</Label>
                  {fieldKey === 'gender' ? (
                    <Select value={formData[fieldKey] || ''} onValueChange={v => setFormData({...formData, [fieldKey]: v})}>
                      <SelectTrigger><SelectValue placeholder="Choisir" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="M">Masculin</SelectItem>
                        <SelectItem value="F">Féminin</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : fieldKey === 'parent_relationship' ? (
                    <Select value={formData[fieldKey] || ''} onValueChange={v => setFormData({...formData, [fieldKey]: v})}>
                      <SelectTrigger><SelectValue placeholder="Choisir" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="père">Père</SelectItem>
                        <SelectItem value="mère">Mère</SelectItem>
                        <SelectItem value="tuteur">Tuteur</SelectItem>
                        <SelectItem value="autre">Autre</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      type={fieldKey === 'date_of_birth' ? 'date' : fieldKey.includes('email') ? 'email' : 'text'}
                      value={formData[fieldKey] || ''}
                      onChange={e => setFormData({...formData, [fieldKey]: e.target.value})}
                      placeholder={FIELD_LABELS[fieldKey]}
                    />
                  )}
                </div>
              ))}

              {config.required_documents.length > 0 && (
                <div className="border-t pt-4">
                  <h2 className="font-semibold text-sm mb-2">Documents à fournir</h2>
                  <p className="text-xs text-muted-foreground mb-3">Veuillez préparer les documents suivants. Ils seront demandés lors de la finalisation.</p>
                  <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                    {config.required_documents.map(doc => <li key={doc}>{doc}</li>)}
                  </ul>
                </div>
              )}

              <Button type="submit" className="w-full btn-facelect" disabled={submitting}>
                {submitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Envoi...</> : 'Soumettre l\'inscription'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
