export const FEEDBACK_KINDS = [
  { key: 'idea', label: 'Suggérer une fonctionnalité', icon: '💡' },
  { key: 'bug', label: 'Signaler un problème', icon: '🐞' },
  { key: 'question', label: 'Poser une question', icon: '❓' },
  { key: 'other', label: 'Autre remarque', icon: '💬' },
] as const;
export const FEEDBACK_STATUS: Record<string, { label: string; cls: string }> = {
  new: { label: 'Reçu', cls: 'bg-blue-100 text-blue-700' },
  in_progress: { label: 'En cours', cls: 'bg-amber-100 text-amber-700' },
  done: { label: 'Traité', cls: 'bg-emerald-100 text-emerald-700' },
  rejected: { label: 'Non retenu', cls: 'bg-muted text-muted-foreground' },
};
export const kindLabel = (k: string) => FEEDBACK_KINDS.find((x) => x.key === k) || FEEDBACK_KINDS[3];
