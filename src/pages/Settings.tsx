import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Building2, Mail, Phone, Globe, User, Shield, FileText, HardDrive } from 'lucide-react';
import { toast } from 'sonner';
import LocalStorageSettings from '@/components/settings/LocalStorageSettings';

export default function Settings() {
  const { user } = useAuth();
  const { profile, loading, updateProfile } = useProfile();

  const [companyName, setCompanyName] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [companyPhone, setCompanyPhone] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setCompanyName(profile.companyName || '');
      setCompanyEmail(profile.companyEmail || '');
      setCompanyPhone(profile.companyPhone || '');
      setCompanyWebsite(profile.companyWebsite || '');
    }
  }, [profile]);

  const handleSaveProfile = async () => {
    setSaving(true);
    await updateProfile({
      companyName,
      companyEmail,
      companyPhone,
      companyWebsite,
    });
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Paramètres</h1>
        <p className="text-muted-foreground mt-1">
          Gérez votre profil et vos préférences
        </p>
      </div>

      <Tabs defaultValue="company" className="space-y-6">
        <TabsList className="grid w-full max-w-lg grid-cols-4">
          <TabsTrigger value="company" className="gap-2">
            <Building2 className="w-4 h-4" />
            <span className="hidden sm:inline">Entreprise</span>
          </TabsTrigger>
          <TabsTrigger value="storage" className="gap-2">
            <HardDrive className="w-4 h-4" />
            <span className="hidden sm:inline">Stockage</span>
          </TabsTrigger>
          <TabsTrigger value="account" className="gap-2">
            <User className="w-4 h-4" />
            <span className="hidden sm:inline">Compte</span>
          </TabsTrigger>
          <TabsTrigger value="export" className="gap-2">
            <FileText className="w-4 h-4" />
            <span className="hidden sm:inline">Export</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="company" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-facelect-blue" />
                Informations de l'entreprise
              </CardTitle>
              <CardDescription>
                Ces informations apparaîtront sur vos documents
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="companyName">Nom de l'entreprise</Label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="companyName"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Votre entreprise"
                      className="input-facelect pl-10"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="companyEmail">Email professionnel</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="companyEmail"
                      type="email"
                      value={companyEmail}
                      onChange={(e) => setCompanyEmail(e.target.value)}
                      placeholder="contact@entreprise.com"
                      className="input-facelect pl-10"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="companyPhone">Téléphone</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="companyPhone"
                      value={companyPhone}
                      onChange={(e) => setCompanyPhone(e.target.value)}
                      placeholder="+243 XXX XXX XXX"
                      className="input-facelect pl-10"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="companyWebsite">Site web</Label>
                  <div className="relative">
                    <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="companyWebsite"
                      value={companyWebsite}
                      onChange={(e) => setCompanyWebsite(e.target.value)}
                      placeholder="www.entreprise.com"
                      className="input-facelect pl-10"
                    />
                  </div>
                </div>
              </div>
              <Button onClick={handleSaveProfile} className="btn-facelect" disabled={saving}>
                {saving ? 'Enregistrement...' : 'Enregistrer les modifications'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="storage" className="space-y-6">
          <LocalStorageSettings />
        </TabsContent>

        <TabsContent value="account" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-facelect-green" />
                Informations du compte
              </CardTitle>
              <CardDescription>
                Détails de votre compte utilisateur
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  value={user?.email || ''}
                  disabled
                  className="input-facelect bg-muted"
                />
              </div>
              <div className="space-y-2">
                <Label>ID Utilisateur</Label>
                <Input
                  value={user?.id || ''}
                  disabled
                  className="input-facelect bg-muted text-xs font-mono"
                />
              </div>
              <div className="space-y-2">
                <Label>Date de création</Label>
                <Input
                  value={user?.created_at ? new Date(user.created_at).toLocaleDateString('fr-FR') : ''}
                  disabled
                  className="input-facelect bg-muted"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="export" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-facelect-blue" />
                Formats d'export électronique
              </CardTitle>
              <CardDescription>
                Conformité facturation électronique 2026
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4">
                <div className="p-4 rounded-lg border bg-gradient-to-r from-facelect-blue/10 to-facelect-green/10">
                  <h4 className="font-semibold mb-1">Factur-X (France)</h4>
                  <p className="text-sm text-muted-foreground">
                    Format hybride PDF + XML. Compatible avec le portail public de facturation français.
                  </p>
                </div>
                <div className="p-4 rounded-lg border bg-gradient-to-r from-facelect-green/10 to-facelect-blue/10">
                  <h4 className="font-semibold mb-1">UBL (Universal Business Language)</h4>
                  <p className="text-sm text-muted-foreground">
                    Standard international ISO/IEC 19845. Utilisé dans l'Union Européenne.
                  </p>
                </div>
                <div className="p-4 rounded-lg border bg-gradient-to-r from-facelect-blue/10 to-facelect-green/10">
                  <h4 className="font-semibold mb-1">CII (Cross Industry Invoice)</h4>
                  <p className="text-sm text-muted-foreground">
                    Format UN/CEFACT. Compatible avec le format ZUGFeRD allemand.
                  </p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mt-4 p-3 rounded-lg bg-muted/50">
                💡 Ces formats sont disponibles lors de l'export de vos documents depuis l'historique.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
