import { useState, useEffect } from 'react';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { useOfflineProfile } from '@/hooks/useOfflineProfile';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Building2, Mail, Phone, Globe, User, Shield, FileText, HardDrive, Wifi, WifiOff, RefreshCw, MapPin, Briefcase, Smartphone, Scale } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import LocalStorageSettings from '@/components/settings/LocalStorageSettings';
import DataSyncSettings from '@/components/settings/DataSyncSettings';
import { SECTORS } from '@/config/sectors';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CURRENCY_CONFIG, ExtendedCurrency, ExchangeRates } from '@/types/invoice';
import { useCurrencyConverter } from '@/hooks/useCurrencyConverter';
import { Switch } from '@/components/ui/switch';
import { Bell } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

export default function Settings() {
  const { user, isOnline, isSyncing, syncData } = useOfflineAuth();
  const { profile, loading, updateProfile } = useOfflineProfile();

  const [companyName, setCompanyName] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [companyPhone, setCompanyPhone] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [companyAddress, setCompanyAddress] = useState('');
  const [companyCity, setCompanyCity] = useState('');
  const [companyCountry, setCompanyCountry] = useState('');
  const [companyPostalCode, setCompanyPostalCode] = useState('');
  const [legalForm, setLegalForm] = useState('');
  const [rccm, setRccm] = useState('');
  const [idNat, setIdNat] = useState('');
  const [taxNumber, setTaxNumber] = useState('');
  const [vatNumber, setVatNumber] = useState('');
  const [shareCapital, setShareCapital] = useState('');
  const [bankDetails, setBankDetails] = useState('');
  const [legalMentions, setLegalMentions] = useState('');
  const [sector, setSector] = useState('');
  const [primaryCurrency, setPrimaryCurrency] = useState<ExtendedCurrency>('USD');
  const [saving, setSaving] = useState(false);
  const [shwaryMerchantId, setShwaryMerchantId] = useState('');
  const [shwaryMerchantKey, setShwaryMerchantKey] = useState('');
  const [shwaryCountry, setShwaryCountry] = useState('DRC');
  const [savingShwary, setSavingShwary] = useState(false);
  const [autoRemindersEnabled, setAutoRemindersEnabled] = useState(false);
  const [reminderDaysThreshold, setReminderDaysThreshold] = useState(7);
  const [reminderRepeatDays, setReminderRepeatDays] = useState(7);
  const [savingReminders, setSavingReminders] = useState(false);
  const [sendingNow, setSendingNow] = useState(false);
  const { rates, lastUpdated, manualMode, setManualRates, disableManualMode, refreshRates } = useCurrencyConverter();
  const [manualDraft, setManualDraft] = useState<ExchangeRates>(rates);

  useEffect(() => { setManualDraft(rates); }, [rates]);

  useEffect(() => {
    if (profile) {
      setCompanyName(profile.companyName || '');
      setCompanyEmail(profile.companyEmail || '');
      setCompanyPhone(profile.companyPhone || '');
      setCompanyWebsite(profile.companyWebsite || '');
      setCompanyAddress(profile.companyAddress || '');
      setCompanyCity(profile.companyCity || '');
      setCompanyCountry(profile.companyCountry || '');
      setCompanyPostalCode(profile.companyPostalCode || '');
      setLegalForm((profile as any).legalForm || '');
      setRccm((profile as any).rccm || '');
      setIdNat((profile as any).idNat || '');
      setTaxNumber((profile as any).taxNumber || '');
      setVatNumber((profile as any).vatNumber || '');
      setShareCapital((profile as any).shareCapital || '');
      setBankDetails((profile as any).bankDetails || '');
      setLegalMentions((profile as any).legalMentions || '');
      setSector(profile.sector || 'entreprise');
      setPrimaryCurrency(((profile as any).primaryCurrency || 'USD') as ExtendedCurrency);
      setShwaryMerchantId((profile as any).shwaryMerchantId || '');
      setShwaryMerchantKey((profile as any).shwaryMerchantKey || '');
      setShwaryCountry((profile as any).shwaryCountry || 'DRC');
    }
  }, [profile]);

  // Charge les préférences de rappels automatiques (colonnes non exposées par useOfflineProfile)
  useEffect(() => {
    if (!user) return;
    supabase
      .from('profiles')
      .select('auto_reminders_enabled, reminder_days_threshold, reminder_repeat_days')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setAutoRemindersEnabled((data as any).auto_reminders_enabled ?? false);
          setReminderDaysThreshold((data as any).reminder_days_threshold ?? 7);
          setReminderRepeatDays((data as any).reminder_repeat_days ?? 7);
        }
      });
  }, [user]);

  const handleSaveReminders = async () => {
    if (!user) return;
    setSavingReminders(true);
    const { error } = await supabase
      .from('profiles')
      .update({
        auto_reminders_enabled: autoRemindersEnabled,
        reminder_days_threshold: Math.max(1, Number(reminderDaysThreshold) || 7),
        reminder_repeat_days: Math.max(1, Number(reminderRepeatDays) || 7),
      } as any)
      .eq('user_id', user.id);
    setSavingReminders(false);
    if (error) toast.error('Erreur : ' + error.message);
    else toast.success('Préférences de rappels enregistrées');
  };

  const handleSendRemindersNow = async () => {
    setSendingNow(true);
    try {
      const { data, error } = await supabase.functions.invoke('send-payment-reminders');
      if (error) throw error;
      toast.success(`Rappels envoyés : ${data?.sent ?? 0} • ignorés : ${data?.skipped ?? 0} • erreurs : ${data?.errors ?? 0}`);
    } catch (e: any) {
      toast.error('Erreur : ' + (e?.message || 'inconnue'));
    } finally {
      setSendingNow(false);
    }
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    await updateProfile({
      companyName,
      companyEmail,
      companyPhone,
      companyWebsite,
      companyAddress,
      companyCity,
      companyCountry,
      companyPostalCode,
      legalForm,
      rccm,
      idNat,
      taxNumber,
      vatNumber,
      shareCapital,
      bankDetails,
      legalMentions,
      sector,
      primaryCurrency,
    } as any);
    setSaving(false);
  };

  const handleSaveShwary = async () => {
    setSavingShwary(true);
    await updateProfile({
      shwaryMerchantId,
      shwaryMerchantKey,
      shwaryCountry,
    } as any);
    setSavingShwary(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 animate-fade-in px-1 sm:px-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Paramètres</h1>
          <p className="text-muted-foreground text-sm sm:text-base mt-1">
            Gérez votre profil et vos préférences
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${
            isOnline 
              ? 'bg-facelect-green/10 text-facelect-green' 
              : 'bg-orange-500/10 text-orange-500'
          }`}>
            {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            <span className="font-medium">{isOnline ? 'En ligne' : 'Hors ligne'}</span>
          </div>
          {isOnline && (
            <Button variant="outline" size="sm" onClick={syncData} disabled={isSyncing} className="gap-1.5">
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              Sync
            </Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="company" className="space-y-4 sm:space-y-6">
        <ScrollArea className="w-full">
          <TabsList className="inline-flex w-auto min-w-full sm:grid sm:w-full sm:max-w-3xl sm:grid-cols-6 h-auto p-1">
            <TabsTrigger value="company" className="flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm whitespace-nowrap">
              <Building2 className="w-4 h-4 shrink-0" />
              <span>{sector === 'ecole' ? 'Établissement' : 'Entreprise'}</span>
            </TabsTrigger>
            <TabsTrigger value="payments" className="flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm whitespace-nowrap">
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>Paiements</span>
            </TabsTrigger>
            <TabsTrigger value="reminders" className="flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm whitespace-nowrap">
              <Bell className="w-4 h-4 shrink-0" />
              <span>Rappels</span>
            </TabsTrigger>
            <TabsTrigger value="storage" className="flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm whitespace-nowrap">
              <HardDrive className="w-4 h-4 shrink-0" />
              <span>Stockage</span>
            </TabsTrigger>
            <TabsTrigger value="sync" className="flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm whitespace-nowrap">
              <RefreshCw className="w-4 h-4 shrink-0" />
              <span>Sync</span>
            </TabsTrigger>
            <TabsTrigger value="account" className="flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm whitespace-nowrap">
              <User className="w-4 h-4 shrink-0" />
              <span>Compte</span>
            </TabsTrigger>
            <TabsTrigger value="export" className="flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm whitespace-nowrap">
              <FileText className="w-4 h-4 shrink-0" />
              <span>Export</span>
            </TabsTrigger>
          </TabsList>
          <ScrollBar orientation="horizontal" className="sm:hidden" />
        </ScrollArea>

        <TabsContent value="company" className="space-y-4 sm:space-y-6">
          <Card>
            <CardHeader className="pb-3 sm:pb-6">
              <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <Building2 className="w-5 h-5 text-facelect-blue" />
                {sector === 'ecole' ? "Informations de l'établissement" : "Informations de l'entreprise"}
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Ces informations apparaîtront sur vos documents
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="companyName" className="text-sm">{sector === 'ecole' ? "Nom de l'établissement" : "Nom de l'entreprise"}</Label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input id="companyName" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder={sector === 'ecole' ? "Nom de l'établissement" : "Votre entreprise"} className="input-facelect pl-10" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="companyEmail" className="text-sm">Email professionnel</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input id="companyEmail" type="email" value={companyEmail} onChange={(e) => setCompanyEmail(e.target.value)} placeholder="contact@entreprise.com" className="input-facelect pl-10" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="companyPhone" className="text-sm">Téléphone</Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="companyPhone" value={companyPhone} onChange={(e) => setCompanyPhone(e.target.value)} placeholder="+243 XXX XXX XXX" className="input-facelect pl-10" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyWebsite" className="text-sm">Site web</Label>
                    <div className="relative">
                      <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="companyWebsite" value={companyWebsite} onChange={(e) => setCompanyWebsite(e.target.value)} placeholder="www.entreprise.com" className="input-facelect pl-10" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Company Address */}
              <div className="pt-4 border-t space-y-4">
                <h4 className="font-semibold flex items-center gap-2 text-sm">
                  <MapPin className="w-4 h-4 text-primary" />
                  Adresse de l'entreprise
                </h4>
                <div className="space-y-2">
                  <Label className="text-sm">Adresse</Label>
                  <Input value={companyAddress} onChange={(e) => setCompanyAddress(e.target.value)} placeholder="Rue, numéro, avenue..." className="input-facelect" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label className="text-sm">Ville</Label>
                    <Input value={companyCity} onChange={(e) => setCompanyCity(e.target.value)} placeholder="Kinshasa" className="input-facelect" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm">Pays</Label>
                    <Input value={companyCountry} onChange={(e) => setCompanyCountry(e.target.value)} placeholder="RDC" className="input-facelect" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm">Code postal</Label>
                    <Input value={companyPostalCode} onChange={(e) => setCompanyPostalCode(e.target.value)} placeholder="00000" className="input-facelect" />
                  </div>
                </div>
              </div>

              {/* Sector Selection */}
              <div className="pt-4 border-t space-y-4">
                {null}
              </div>

              {/* Informations légales */}
              <div className="pt-4 border-t space-y-4">
                <h4 className="font-semibold flex items-center gap-2 text-sm">
                  <Scale className="w-4 h-4 text-primary" />
                  Informations légales
                </h4>
                <p className="text-xs text-muted-foreground">
                  Ces mentions apparaîtront automatiquement sur vos documents (factures, devis, reçus...).
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-sm">Forme juridique</Label>
                    <Input value={legalForm} onChange={(e) => setLegalForm(e.target.value)} placeholder="SARL, SA, Établissement..." className="input-facelect" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm">RCCM</Label>
                    <Input value={rccm} onChange={(e) => setRccm(e.target.value)} placeholder="CD/KIN/RCCM/00-A-0000" className="input-facelect" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm">ID National</Label>
                    <Input value={idNat} onChange={(e) => setIdNat(e.target.value)} placeholder="01-A0000-N00000A" className="input-facelect" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm">N° Impôt (NIF)</Label>
                    <Input value={taxNumber} onChange={(e) => setTaxNumber(e.target.value)} placeholder="A0000000A" className="input-facelect" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm">N° TVA</Label>
                    <Input value={vatNumber} onChange={(e) => setVatNumber(e.target.value)} placeholder="TVA000000000" className="input-facelect" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm">Capital social</Label>
                    <Input value={shareCapital} onChange={(e) => setShareCapital(e.target.value)} placeholder="5 000 USD" className="input-facelect" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm">Coordonnées bancaires</Label>
                  <Textarea value={bankDetails} onChange={(e) => setBankDetails(e.target.value)} placeholder="Banque, IBAN / N° de compte, SWIFT..." rows={3} className="input-facelect" />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm">Mentions légales / conditions</Label>
                  <Textarea value={legalMentions} onChange={(e) => setLegalMentions(e.target.value)} placeholder="Pénalités de retard, conditions de paiement..." rows={3} className="input-facelect" />
                </div>
              </div>

              {/* Sector Selection */}
              <div className="pt-4 border-t space-y-4">
                <h4 className="font-semibold flex items-center gap-2 text-sm">
                  <Briefcase className="w-4 h-4 text-primary" />
                  Secteur d'activité
                </h4>
                <p className="text-xs text-muted-foreground">
                  Changez votre secteur pour adapter l'interface à votre domaine d'activité.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {SECTORS.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setSector(s.key)}
                      className={`p-3 rounded-xl border-2 text-left transition-all duration-200 ${
                        sector === s.key
                          ? 'border-primary bg-primary/10 shadow-md'
                          : 'border-border hover:border-primary/50 hover:bg-muted/50'
                      }`}
                    >
                      <div className="text-2xl mb-1">{s.icon}</div>
                      <div className="font-semibold text-sm">{s.label}</div>
                      <div className="text-[10px] text-muted-foreground leading-tight mt-0.5">{s.description}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Primary Currency */}
              <div className="pt-4 border-t space-y-3">
                <h4 className="font-semibold flex items-center gap-2 text-sm">
                  💱 Devise principale
                </h4>
                <p className="text-xs text-muted-foreground">
                  Toutes les valeurs (tableau de bord, rapports, dettes, dépenses) seront affichées dans cette devise. Les montants enregistrés dans une autre devise seront convertis automatiquement via le taux de change en temps réel.
                </p>
                <Select value={primaryCurrency} onValueChange={(v) => setPrimaryCurrency(v as ExtendedCurrency)}>
                  <SelectTrigger className="max-w-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(CURRENCY_CONFIG) as ExtendedCurrency[]).map((c) => (
                      <SelectItem key={c} value={c}>
                        {CURRENCY_CONFIG[c].symbol} — {CURRENCY_CONFIG[c].name} ({c})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {lastUpdated && (
                  <p className="text-[11px] text-muted-foreground">
                    Taux en cache : 1 USD = {rates.EUR?.toFixed(2)} EUR · {rates.CDF?.toFixed(0)} CDF · {rates.XAF?.toFixed(0)} XAF · mis à jour {new Date(lastUpdated).toLocaleString('fr-FR')}
                  </p>
                )}

                {/* Manual rates */}
                <div className="mt-4 p-3 rounded-lg border bg-muted/30 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm">Taux manuel {manualMode && <span className="text-xs text-green-600">(actif)</span>}</p>
                      <p className="text-[11px] text-muted-foreground">Figez vos taux pour rapports/dépenses/dettes, même hors ligne.</p>
                    </div>
                    {manualMode ? (
                      <Button variant="outline" size="sm" onClick={async () => { await disableManualMode(); toast.success('Taux automatiques rétablis'); }}>
                        Désactiver
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => refreshRates()}>Actualiser API</Button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(['EUR','GBP','CDF','XAF','XOF'] as ExtendedCurrency[]).map(c => (
                      <div key={c} className="space-y-1">
                        <Label className="text-[11px]">1 USD = ? {c}</Label>
                        <Input
                          type="number" step="0.0001"
                          value={manualDraft[c] ?? 0}
                          onChange={(e) => setManualDraft(d => ({ ...d, [c]: Number(e.target.value) }))}
                        />
                      </div>
                    ))}
                  </div>
                  <Button size="sm" onClick={async () => { await setManualRates(manualDraft); toast.success('Taux manuels enregistrés'); }}>
                    {manualMode ? 'Mettre à jour les taux manuels' : 'Activer les taux manuels'}
                  </Button>
                </div>
              </div>

              <Button onClick={handleSaveProfile} className="btn-facelect w-full sm:w-auto" disabled={saving}>
                {saving ? 'Enregistrement...' : 'Enregistrer les modifications'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="storage" className="space-y-4 sm:space-y-6">
          <LocalStorageSettings />
        </TabsContent>

        <TabsContent value="payments" className="space-y-4 sm:space-y-6">
          <Card>
            <CardHeader className="pb-3 sm:pb-6">
              <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <Smartphone className="w-5 h-5 text-primary" />
                Shwary — Mobile Money
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Configurez vos identifiants Shwary pour recevoir les paiements Mobile Money (RDC, Kenya, Ouganda).
                Créez un compte sur <a href="https://app.shwary.com" target="_blank" rel="noopener" className="text-primary underline">app.shwary.com</a> puis générez une clé marchande.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-sm">Identifiant marchand (Merchant ID)</Label>
                <Input value={shwaryMerchantId} onChange={(e) => setShwaryMerchantId(e.target.value)} placeholder="ex. f5a9f5db-1b33-4d76-9168-0035a6f71170" className="font-mono text-xs" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm">Clé marchande (Merchant Key)</Label>
                <Input type="password" value={shwaryMerchantKey} onChange={(e) => setShwaryMerchantKey(e.target.value)} placeholder="shwary_live_merchant_secret" className="font-mono text-xs" />
                <p className="text-[11px] text-muted-foreground">⚠️ La clé n'est affichée qu'une seule fois sur Shwary. Sauvegardez-la ici.</p>
              </div>
              <div className="space-y-2">
                <Label className="text-sm">Pays</Label>
                <Select value={shwaryCountry} onValueChange={setShwaryCountry}>
                  <SelectTrigger className="max-w-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DRC">🇨🇩 RDC (CDF)</SelectItem>
                    <SelectItem value="KE">🇰🇪 Kenya (KES)</SelectItem>
                    <SelectItem value="UG">🇺🇬 Ouganda (UGX)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
                Une fois configuré, un lien de paiement <strong>Mobile Money</strong> sera automatiquement ajouté à vos partages
                de factures et rappels de dettes. Vos clients pourront payer directement via leur téléphone.
              </div>
              <Button onClick={handleSaveShwary} className="btn-facelect" disabled={savingShwary}>
                {savingShwary ? 'Enregistrement…' : 'Enregistrer Shwary'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sync" className="space-y-4 sm:space-y-6">
          <DataSyncSettings />
        </TabsContent>

        <TabsContent value="reminders" className="space-y-4 sm:space-y-6">
          <Card>
            <CardHeader className="pb-3 sm:pb-6">
              <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <Bell className="w-5 h-5 text-facelect-blue" />
                Rappels de paiement automatiques
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Un email est envoyé aux clients dont la facture reste impayée après le délai configuré, puis relancé selon l'intervalle choisi.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <Label className="text-sm font-medium">Activer les rappels automatiques</Label>
                  <p className="text-xs text-muted-foreground mt-1">Un cron quotidien vérifie les factures impayées et envoie l'email si nécessaire.</p>
                </div>
                <Switch checked={autoRemindersEnabled} onCheckedChange={setAutoRemindersEnabled} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm">Premier rappel après (jours)</Label>
                  <Input type="number" min={1} value={reminderDaysThreshold} onChange={(e) => setReminderDaysThreshold(parseInt(e.target.value) || 7)} />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm">Relancer tous les (jours)</Label>
                  <Input type="number" min={1} value={reminderRepeatDays} onChange={(e) => setReminderRepeatDays(parseInt(e.target.value) || 7)} />
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button onClick={handleSaveReminders} className="btn-facelect" disabled={savingReminders}>
                  {savingReminders ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
                <Button variant="outline" onClick={handleSendRemindersNow} disabled={sendingNow}>
                  {sendingNow ? 'Envoi…' : 'Envoyer les rappels maintenant'}
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                💡 Les rappels utilisent l'adresse email du client enregistrée sur la facture. Les factures sans email sont ignorées.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account" className="space-y-4 sm:space-y-6">
          <Card>
            <CardHeader className="pb-3 sm:pb-6">
              <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <Shield className="w-5 h-5 text-facelect-green" />
                Informations du compte
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Détails de votre compte utilisateur
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-sm">Email</Label>
                <Input value={user?.email || ''} disabled className="input-facelect bg-muted text-sm" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm">ID Utilisateur</Label>
                <Input value={user?.id || ''} disabled className="input-facelect bg-muted text-xs font-mono truncate" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm">Date de création</Label>
                <Input value={user?.created_at ? new Date(user.created_at).toLocaleDateString('fr-FR') : ''} disabled className="input-facelect bg-muted text-sm" />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="export" className="space-y-4 sm:space-y-6">
          <Card>
            <CardHeader className="pb-3 sm:pb-6">
              <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <FileText className="w-5 h-5 text-facelect-blue" />
                Formats d'export électronique
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Conformité facturation électronique 2026
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:gap-4">
                <div className="p-3 sm:p-4 rounded-lg border bg-gradient-to-r from-facelect-blue/10 to-facelect-green/10">
                  <h4 className="font-semibold mb-1 text-sm sm:text-base">Factur-X (France)</h4>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Format hybride PDF + XML. Compatible avec le portail public de facturation français.
                  </p>
                </div>
                <div className="p-3 sm:p-4 rounded-lg border bg-gradient-to-r from-facelect-green/10 to-facelect-blue/10">
                  <h4 className="font-semibold mb-1 text-sm sm:text-base">UBL (Universal Business Language)</h4>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Standard international ISO/IEC 19845. Utilisé dans l'Union Européenne.
                  </p>
                </div>
                <div className="p-3 sm:p-4 rounded-lg border bg-gradient-to-r from-facelect-blue/10 to-facelect-green/10">
                  <h4 className="font-semibold mb-1 text-sm sm:text-base">CII (Cross Industry Invoice)</h4>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Format UN/CEFACT. Compatible avec le format ZUGFeRD allemand.
                  </p>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground mt-4 p-3 rounded-lg bg-muted/50">
                💡 Ces formats sont disponibles lors de l'export de vos documents depuis l'historique.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
