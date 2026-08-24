import { buildLegalParts, isLegalFieldEnabled, LegalFieldConfig, LegalValues } from '@/lib/legalInfo';

interface Props {
  values: LegalValues;
  fields: LegalFieldConfig[];
  companyName?: string | null;
}

/**
 * Aperçu en temps réel du bloc « Informations légales » tel qu'il apparaît
 * sur les documents (sous l'émetteur, et dans le pied de page).
 */
export default function LegalInfoBlockPreview({ values, fields, companyName }: Props) {
  const parts = buildLegalParts(values, fields, 'fr');
  const showBank = isLegalFieldEnabled(fields, 'bankDetails') && !!values.bankDetails;
  const showMentions = isLegalFieldEnabled(fields, 'legalMentions') && !!values.legalMentions;
  const empty = parts.length === 0 && !showBank && !showMentions;

  return (
    <div className="rounded-xl border bg-card p-4 space-y-4">
      <p className="text-xs font-medium text-muted-foreground">Aperçu du document (temps réel)</p>

      {empty ? (
        <p className="text-xs text-muted-foreground italic">
          Aucune mention active — vos documents n'afficheront pas de bloc légal.
        </p>
      ) : (
        <div className="space-y-4">
          {/* Bloc émetteur */}
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">Émetteur</p>
            <p className="text-sm font-bold">{companyName || 'Votre entreprise'}</p>
            {parts.length > 0 && (
              <p className="text-[10px] leading-snug text-muted-foreground mt-1">{parts.join(' • ')}</p>
            )}
          </div>

          {showBank && (
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-[11px] font-semibold">Coordonnées bancaires :</p>
              <p className="text-[10px] whitespace-pre-line text-muted-foreground">{values.bankDetails}</p>
            </div>
          )}

          {/* Pied de page */}
          <div className="rounded-lg border-t-2 border-primary/40 bg-muted/40 p-3">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">Pied de page</p>
            {parts.length > 0 && (
              <p className="text-[9px] leading-snug text-muted-foreground">{parts.join(' • ')}</p>
            )}
            {showMentions && (
              <p className="text-[9px] leading-snug text-muted-foreground whitespace-pre-line mt-1">
                {values.legalMentions}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
