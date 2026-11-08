export const FEATURES = [
  { key: 'clients', label: 'Clients', icon: '👥' },
  { key: 'products', label: 'Produits & Stock', icon: '📦' },
  { key: 'invoices', label: 'Factures & Documents', icon: '📄' },
  { key: 'templates', label: 'Modèles', icon: '🎨' },
  { key: 'contracts', label: 'Contrats', icon: '📝' },
  { key: 'debts', label: 'Dettes & Créances', icon: '💰' },
  { key: 'subscriptions', label: 'Abonnements', icon: '🔄' },
  { key: 'services', label: 'Catalogue Services', icon: '🛠️' },
  { key: 'reports', label: 'Rapports', icon: '📊' },
  { key: 'stock', label: 'Stock', icon: '📋' },
  { key: 'settings', label: 'Paramètres', icon: '⚙️' },
] as const;

export const PERMISSION_LEVELS = [
  { value: 'none', label: 'Aucun accès', color: 'text-destructive' },
  { value: 'read', label: 'Lecture seule', color: 'text-amber-600' },
  { value: 'write', label: 'Lecture & Modification', color: 'text-green-600' },
] as const;

export type PermissionLevel = 'none' | 'read' | 'write';
export type Permissions = Record<string, PermissionLevel>;

export interface TeamRole {
  id: string;
  ownerId: string;
  name: string;
  description: string | null;
  permissions: Permissions;
  createdAt: string;
  updatedAt: string;
}

const LEVELS = new Set(['none', 'read', 'write']);

/** Every feature gets a valid level; anything missing or unknown means no access. */
export function normalizePermissions(input: Record<string, unknown> | null | undefined): Permissions {
  return Object.fromEntries(FEATURES.map(f => {
    const v = input?.[f.key];
    return [f.key, typeof v === 'string' && LEVELS.has(v) ? v : 'none'];
  })) as Permissions;
}

const sensitive = (key: string) => key === 'settings' || key === 'templates';

export const DEFAULT_ROLE_PRESETS: { name: string; description: string; permissions: Permissions }[] = [
  { name: 'Administrateur', description: 'Accès complet en lecture et modification', permissions: normalizePermissions(Object.fromEntries(FEATURES.map(f => [f.key, 'write']))) },
  { name: 'Éditeur', description: 'Crée et modifie, consulte seulement les modèles et paramètres', permissions: normalizePermissions(Object.fromEntries(FEATURES.map(f => [f.key, sensitive(f.key) ? 'read' : 'write']))) },
  { name: 'Lecteur', description: 'Consulte sans rien modifier, sans modèles ni paramètres', permissions: normalizePermissions(Object.fromEntries(FEATURES.map(f => [f.key, sensitive(f.key) ? 'none' : 'read']))) },
];

export function validateRoleName(name: string, roles: Pick<TeamRole, 'id' | 'name'>[], editingId?: string | null): string | null {
  const clean = name.trim();
  if (!clean) return 'Donnez un nom à la catégorie';
  if (clean.length > 40) return 'Nom trop long (40 caractères maximum)';
  const key = clean.toLocaleLowerCase('fr');
  if (roles.some(r => r.id !== editingId && r.name.trim().toLocaleLowerCase('fr') === key)) return 'Une catégorie porte déjà ce nom';
  return null;
}

export function permissionSummary(perms: Permissions) {
  const values = FEATURES.map(f => perms[f.key] || 'none');
  return { write: values.filter(v => v === 'write').length, read: values.filter(v => v === 'read').length, none: values.filter(v => v === 'none').length };
}

/** A category still assigned to members cannot be deleted. */
export function canDeleteRole(roleId: string, members: { roleId?: string | null }[]) {
  return !members.some(m => m.roleId === roleId);
}
