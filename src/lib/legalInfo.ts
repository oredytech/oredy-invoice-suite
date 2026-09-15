import { z } from 'zod';
import type { Language } from '@/types/invoice';

export type LegalFieldKey =
  | 'legalForm'
  | 'rccm'
  | 'idNat'
  | 'taxNumber'
  | 'vatNumber'
  | 'shareCapital'
  | 'bankDetails'
  | 'legalMentions';

export interface LegalFieldConfig {
  key: LegalFieldKey;
  enabled: boolean;
}

/** Champs affichés en ligne (bloc compact sous l'émetteur + pied de page) */
export const INLINE_LEGAL_FIELDS: LegalFieldKey[] = [
  'legalForm',
  'rccm',
  'idNat',
  'taxNumber',
  'vatNumber',
  'shareCapital',
];

/** Champs affichés en bloc (multi-lignes) */
export const BLOCK_LEGAL_FIELDS: LegalFieldKey[] = ['bankDetails', 'legalMentions'];

export const ALL_LEGAL_FIELDS: LegalFieldKey[] = [...INLINE_LEGAL_FIELDS, ...BLOCK_LEGAL_FIELDS];

export const DEFAULT_LEGAL_FIELDS: LegalFieldConfig[] = ALL_LEGAL_FIELDS.map((key) => ({
  key,
  enabled: true,
}));

/** Champs obligatoires : sans eux les documents seraient incomplets */
export const REQUIRED_LEGAL_FIELDS: LegalFieldKey[] = ['legalForm', 'rccm', 'idNat', 'taxNumber'];

export const LEGAL_FIELD_LABELS: Record<LegalFieldKey, Record<Language, string>> = {
  legalForm: { fr: 'Forme juridique', en: 'Legal form', es: 'Forma jurídica', sw: 'Aina ya kisheria' },
  rccm: { fr: 'RCCM', en: 'Trade register', es: 'Registro mercantil', sw: 'Usajili wa biashara' },
  idNat: { fr: 'ID Nat.', en: 'National ID', es: 'ID Nacional', sw: 'Kitambulisho cha kitaifa' },
  taxNumber: { fr: 'N° Impôt', en: 'Tax No.', es: 'N° Fiscal', sw: 'Namba ya kodi' },
  vatNumber: { fr: 'N° TVA', en: 'VAT No.', es: 'N° IVA', sw: 'Namba ya VAT' },
  shareCapital: { fr: 'Capital social', en: 'Share capital', es: 'Capital social', sw: 'Mtaji wa kampuni' },
  bankDetails: { fr: 'Coordonnées bancaires', en: 'Bank details', es: 'Datos bancarios', sw: 'Taarifa za benki' },
  legalMentions: { fr: 'Mentions légales', en: 'Legal notice', es: 'Aviso legal', sw: 'Taarifa za kisheria' },
};

/** Libellés + aides pour l'écran Paramètres */
export const LEGAL_FIELD_UI: Record<LegalFieldKey, { label: string; placeholder: string }> = {
  legalForm: { label: 'Forme juridique', placeholder: 'SARL, SA, Établissement...' },
  rccm: { label: 'RCCM', placeholder: 'CD/KIN/RCCM/00-A-0000' },
  idNat: { label: 'ID National', placeholder: '01-A0000-N00000A' },
  taxNumber: { label: 'N° Impôt (NIF)', placeholder: 'A0000000A' },
  vatNumber: { label: 'N° TVA', placeholder: 'TVA000000000' },
  shareCapital: { label: 'Capital social', placeholder: '5 000 USD' },
  bankDetails: { label: 'Coordonnées bancaires', placeholder: 'Banque, IBAN / N° de compte, SWIFT...' },
  legalMentions: { label: 'Mentions légales / conditions', placeholder: 'Pénalités de retard, conditions de paiement...' },
};

export type LegalValues = Partial<Record<LegalFieldKey, string | null | undefined>>;

export interface LegalSnapshot extends LegalValues {
  fields?: LegalFieldConfig[];
  savedAt?: string;
}

/** Fusionne une config stockée avec les valeurs par défaut (ordre conservé, champs manquants ajoutés) */
export function normalizeLegalFields(raw: unknown): LegalFieldConfig[] {
  const result: LegalFieldConfig[] = [];
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      const key = (entry as any)?.key as LegalFieldKey;
      if (ALL_LEGAL_FIELDS.includes(key) && !result.some((r) => r.key === key)) {
        result.push({ key, enabled: (entry as any)?.enabled !== false });
      }
    }
  }
  for (const key of ALL_LEGAL_FIELDS) {
    if (!result.some((r) => r.key === key)) result.push({ key, enabled: true });
  }
  return result;
}

export function isLegalFieldEnabled(fields: LegalFieldConfig[], key: LegalFieldKey): boolean {
  const found = fields.find((f) => f.key === key);
  return found ? found.enabled : true;
}

/** Construit les mentions en ligne, dans l'ordre configuré par l'utilisateur */
export function buildLegalParts(
  values: LegalValues | null | undefined,
  fields: LegalFieldConfig[] = DEFAULT_LEGAL_FIELDS,
  language: Language = 'fr'
): string[] {
  if (!values) return [];
  return fields
    .filter((f) => f.enabled && INLINE_LEGAL_FIELDS.includes(f.key))
    .map((f) => {
      const value = (values as any)[f.key];
      if (!value) return null;
      const label = LEGAL_FIELD_LABELS[f.key][language] || LEGAL_FIELD_LABELS[f.key].fr;
      return `${label}: ${value}`;
    })
    .filter(Boolean) as string[];
}

const text = (max: number) => z.string().trim().max(max, `Maximum ${max} caractères`);

export const legalInfoSchema = z.object({
  legalForm: text(60),
  rccm: text(60),
  idNat: text(60),
  taxNumber: text(60),
  vatNumber: text(60),
  shareCapital: text(60),
  bankDetails: text(600),
  legalMentions: text(1200),
});

const REQUIRED_MESSAGES: Partial<Record<LegalFieldKey, string>> = {
  legalForm: 'La forme juridique est obligatoire (ex : SARL)',
  rccm: 'Le numéro RCCM est obligatoire sur vos documents',
  idNat: "L'identification nationale est obligatoire",
  taxNumber: "Le numéro d'impôt (NIF) est obligatoire",
};

/**
 * Valide les informations légales.
 * Un champ obligatoire désactivé n'est pas exigé (l'utilisateur a choisi de le masquer).
 */
export function validateLegalInfo(
  values: Record<LegalFieldKey, string>,
  fields: LegalFieldConfig[] = DEFAULT_LEGAL_FIELDS
): Partial<Record<LegalFieldKey, string>> {
  const errors: Partial<Record<LegalFieldKey, string>> = {};

  const parsed = legalInfoSchema.safeParse(values);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as LegalFieldKey;
      if (key && !errors[key]) errors[key] = issue.message;
    }
  }

  for (const key of REQUIRED_LEGAL_FIELDS) {
    if (!isLegalFieldEnabled(fields, key)) continue;
    if (!values[key] || !values[key].trim()) {
      errors[key] = REQUIRED_MESSAGES[key] || 'Ce champ est obligatoire';
    } else if (values[key].trim().length < 2) {
      errors[key] = 'Valeur trop courte';
    }
  }

  return errors;
}

export function buildLegalSnapshot(
  values: LegalValues,
  fields: LegalFieldConfig[]
): LegalSnapshot {
  const snapshot: LegalSnapshot = { fields, savedAt: new Date().toISOString() };
  for (const key of ALL_LEGAL_FIELDS) {
    snapshot[key] = (values as any)[key] || null;
  }
  return snapshot;
}

/** Résumé lisible d'une version d'informations légales */
export function summarizeLegalSnapshot(snapshot: LegalSnapshot | null | undefined): string {
  if (!snapshot) return 'Aucune information légale';
  const parts = buildLegalParts(snapshot, normalizeLegalFields(snapshot.fields), 'fr');
  return parts.length ? parts.join(' • ') : 'Aucune mention active';
}
