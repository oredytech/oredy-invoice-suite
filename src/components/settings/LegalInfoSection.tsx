import { useEffect, useMemo, useState } from 'react';
import { Scale, ArrowUp, ArrowDown, History, AlertCircle, Save } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { useOfflineProfile } from '@/hooks/useOfflineProfile';
import { useLegalHistory } from '@/hooks/useLegalHistory';
import LegalInfoBlockPreview from './LegalInfoBlockPreview';
import {
  ALL_LEGAL_FIELDS,
  BLOCK_LEGAL_FIELDS,
  DEFAULT_LEGAL_FIELDS,
  LEGAL_FIELD_UI,
  LegalFieldConfig,
  LegalFieldKey,
  REQUIRED_LEGAL_FIELDS,
  buildLegalSnapshot,
  normalizeLegalFields,
  summarizeLegalSnapshot,
  validateLegalInfo,
} from '@/lib/legalInfo';

type Values = Record<LegalFieldKey, string>;

const emptyValues = (): Values =>
  ALL_LEGAL_FIELDS.reduce((acc, k) => ({ ...acc, [k]: '' }), {} as Values);

export default function LegalInfoSection() {
  const { profile, updateProfile } = useOfflineProfile();
  const { history, recordChange } = useLegalHistory();

  const [values, setValues] = useState<Values>(emptyValues());
  const [fields, setFields] = useState<LegalFieldConfig[]>(DEFAULT_LEGAL_FIELDS);
  const [errors, setErrors] = useState<Partial<Record<LegalFieldKey, string>>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    const next = emptyValues();
    ALL_LEGAL_FIELDS.forEach((k) => {
      next[k] = ((profile as any)[k] as string) || '';
    });
    setValues(next);
    setFields(normalizeLegalFields((profile as any).legalFieldsConfig));
  }, [profile]);

  const setValue = (key: LegalFieldKey, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const { [key]: _drop, ...rest } = prev;
      return rest;
    });
  };

  const toggleField = (key: LegalFieldKey) =>
    setFields((prev) => prev.map((f) => (f.key === key ? { ...f, enabled: !f.enabled } : f)));

  const move = (index: number, direction: -1 | 1) =>
    setFields((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const orderedFields = useMemo(() => fields, [fields]);

  const handleSave = async () => {
    const validation = validateLegalInfo(values, fields);
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      toast.error('Informations légales incomplètes — corrigez les champs signalés');
      return;
    }

    setSaving(true);
    const payload: Record<string, string | null> = {};
    ALL_LEGAL_FIELDS.forEach((k) => {
      payload[k] = values[k].trim() || null;
    });

    const ok = await updateProfile({ ...(payload as any), legalFieldsConfig: fields } as any);
    if (ok) {
      await recordChange(buildLegalSnapshot(payload as any, fields));
    }
    setSaving(false);
  };

  return (
    <div className="pt-4 border-t space-y-5">
      <div>
        <h4 className="font-semibold flex items-center gap-2 text-sm">
          <Scale className="w-4 h-4 text-primary" />
          Informations légales
        </h4>
        <p className="text-xs text-muted-foreground mt-1">
          Ces mentions apparaissent automatiquement sur tous vos documents (factures, devis, reçus...).
          Les champs marqués d'un <span className="text-destructive">*</span> sont obligatoires.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Champs + ordre */}
        <div className="space-y-3">
          {orderedFields.map((field, index) => {
            const ui = LEGAL_FIELD_UI[field.key];
            const required = REQUIRED_LEGAL_FIELDS.includes(field.key);
            const isBlock = BLOCK_LEGAL_FIELDS.includes(field.key);
            const error = errors[field.key];
            return (
              <div
                key={field.key}
                className={`rounded-xl border p-3 space-y-2 ${field.enabled ? '' : 'opacity-60'} ${
                  error ? 'border-destructive' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-sm flex items-center gap-1">
                    {ui.label}
                    {required && <span className="text-destructive">*</span>}
                  </Label>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => move(index, -1)}
                      disabled={index === 0}
                      aria-label={`Monter ${ui.label}`}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => move(index, 1)}
                      disabled={index === orderedFields.length - 1}
                      aria-label={`Descendre ${ui.label}`}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </Button>
                    <Switch
                      checked={field.enabled}
                      onCheckedChange={() => toggleField(field.key)}
                      aria-label={`Afficher ${ui.label} sur les documents`}
                    />
                  </div>
                </div>
                {isBlock ? (
                  <Textarea
                    value={values[field.key]}
                    onChange={(e) => setValue(field.key, e.target.value)}
                    placeholder={ui.placeholder}
                    rows={3}
                    className="input-facelect"
                  />
                ) : (
                  <Input
                    value={values[field.key]}
                    onChange={(e) => setValue(field.key, e.target.value)}
                    placeholder={ui.placeholder}
                    className="input-facelect"
                  />
                )}
                {error && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {error}
                  </p>
                )}
              </div>
            );
          })}

          <Button onClick={handleSave} disabled={saving} className="btn-oredy gap-2 w-full sm:w-auto">
            <Save className="w-4 h-4" />
            {saving ? 'Enregistrement...' : 'Enregistrer les informations légales'}
          </Button>
        </div>

        {/* Aperçu + historique */}
        <div className="space-y-4">
          <LegalInfoBlockPreview
            values={values}
            fields={fields}
            companyName={profile?.companyName}
          />

          <div className="rounded-xl border bg-card p-4 space-y-3">
            <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" />
              Historique des changements
            </p>
            {history.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">
                Aucune version enregistrée pour le moment.
              </p>
            ) : (
              <ul className="space-y-2 max-h-64 overflow-y-auto">
                {history.map((entry, i) => (
                  <li key={entry.id} className="text-xs border-l-2 border-primary/40 pl-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">
                        {new Date(entry.createdAt).toLocaleString('fr-FR')}
                      </span>
                      {i === 0 && <Badge variant="secondary" className="text-[10px]">Version actuelle</Badge>}
                    </div>
                    <p className="text-muted-foreground leading-snug break-words">
                      {summarizeLegalSnapshot(entry.snapshot)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
