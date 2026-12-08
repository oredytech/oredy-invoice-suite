import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useState } from 'react';
import { useTeamMembers, TeamMember } from '@/hooks/useTeamMembers';
import { useTeamRoles } from '@/hooks/useTeamRoles';
import { FEATURES, PERMISSION_LEVELS, canDeleteRole, normalizePermissions, permissionSummary, validateRoleName, type Permissions, type TeamRole } from '@/lib/teamRoles';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UserPlus, Users, Shield, Trash2, Edit, Mail, CheckCircle2, Tags, Plus, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

const LEGACY_LABELS: Record<string, string> = { admin: 'Administrateur', editor: 'Éditeur', viewer: 'Lecteur' };

const permColor = (level: string) => level === 'write' ? 'text-green-600' : level === 'read' ? 'text-amber-600' : 'text-destructive';
const permLabel = (level: string) => level === 'write' ? 'Modification' : level === 'read' ? 'Lecture' : 'Aucun';

function PermissionGrid({ value, onChange }: { value: Permissions; onChange: (p: Permissions) => void }) {
  return (
    <div className="border rounded-xl divide-y">
      {FEATURES.map(f => (
        <div key={f.key} className="flex items-center justify-between gap-2 p-3">
          <span className="text-sm min-w-0 break-words"><EmojiIcon e={f.icon} className="mr-1 h-3.5 w-3.5" />{f.label}</span>
          <Select value={value[f.key] || 'none'} onValueChange={v => onChange({ ...value, [f.key]: v as Permissions[string] })}>
            <SelectTrigger className="w-40 sm:w-48 h-8 text-xs shrink-0" aria-label={`Accès ${f.label}`}><SelectValue /></SelectTrigger>
            <SelectContent>
              {PERMISSION_LEVELS.map(l => <SelectItem key={l.value} value={l.value}><span className={l.color}>{l.label}</span></SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      ))}
    </div>
  );
}

function AccessChips({ permissions }: { permissions: Record<string, string> }) {
  return (
    <div className="flex flex-wrap gap-2">
      {FEATURES.map(f => {
        const level = permissions[f.key] || 'none';
        if (level === 'none') return null;
        return <span key={f.key} className={`text-xs px-2 py-0.5 rounded-full bg-muted ${permColor(level)}`}><EmojiIcon e={f.icon} className="mr-1 h-3 w-3" />{f.label} : {permLabel(level)}</span>;
      })}
    </div>
  );
}

export default function TeamManager() {
  const { members, loading, addMember, updateMember, removeMember, resendConnectionEmail, refetch } = useTeamMembers();
  const { roles, saveRole, deleteRole, createDefaultRoles, refetch: refetchRoles } = useTeamRoles();
  const [tab, setTab] = useState('members');
  const [showAdd, setShowAdd] = useState(false);
  const [email, setEmail] = useState('');
  const [inviteRoleId, setInviteRoleId] = useState('');
  const [editMember, setEditMember] = useState<TeamMember | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [roleDraft, setRoleDraft] = useState<{ id?: string; name: string; description: string; permissions: Permissions } | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const roleById = (id?: string | null) => roles.find(r => r.id === id);
  const membersOf = (roleId: string) => members.filter(m => m.roleId === roleId).length;

  const openInvite = () => {
    setEmail('');
    setInviteRoleId(roles[0]?.id || '');
    setShowAdd(true);
  };

  const handleAdd = async () => {
    const clean = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) { toast.error('Entrez un email valide'); return; }
    const role = roleById(inviteRoleId);
    if (!role) { toast.error('Choisissez une catégorie'); return; }
    setSaving(true);
    await addMember(clean, role.name, role.permissions, role.id);
    setSaving(false);
    setShowAdd(false);
  };

  const handleUpdateMember = async () => {
    if (!editMember) return;
    const role = roleById(editMember.roleId);
    await updateMember(editMember.id, {
      isActive: editMember.isActive,
      ...(role ? { roleId: role.id, role: role.name, permissions: role.permissions } : {}),
    });
    setEditMember(null);
  };

  const openRole = (role?: TeamRole) => {
    setRoleError(null);
    setRoleDraft(role
      ? { id: role.id, name: role.name, description: role.description || '', permissions: role.permissions }
      : { name: '', description: '', permissions: normalizePermissions({}) });
  };

  const handleSaveRole = async () => {
    if (!roleDraft) return;
    const err = validateRoleName(roleDraft.name, roles, roleDraft.id);
    setRoleError(err);
    if (err) return;
    setSaving(true);
    const saved = await saveRole(roleDraft);
    setSaving(false);
    if (saved) { setRoleDraft(null); if (roleDraft.id) void refetch(); }
  };

  const handleDeleteRole = async (role: TeamRole) => {
    if (!canDeleteRole(role.id, members)) { toast.error(`Changez d'abord la catégorie des ${membersOf(role.id)} membre(s) concerné(s)`); return; }
    if (confirm(`Supprimer la catégorie « ${role.name} » ?`)) await deleteRole(role.id);
  };

  const roleLabel = (m: TeamMember) => roleById(m.roleId)?.name || LEGACY_LABELS[m.role] || m.role;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Users className="w-6 h-6 text-primary shrink-0" />
          <div className="min-w-0">
            <h1 className="text-xl font-bold">Gestion de l'équipe</h1>
            <p className="text-sm text-muted-foreground">Créez des catégories d'accès, puis invitez vos membres dans une catégorie</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => { void refetch(); void refetchRoles(); }} className="gap-2">
            <RefreshCw className="w-4 h-4" /> Actualiser
          </Button>
          <Button onClick={openInvite} className="gap-2" disabled={roles.length === 0}>
            <UserPlus className="w-4 h-4" /> Ajouter un membre
          </Button>
        </div>
      </div>

      {roles.length === 0 && (
        <Card className="rounded-xl border-dashed">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <p className="text-sm">Commencez par créer vos catégories (ex. Administrateur, Éditeur, Lecteur). Vous choisirez ensuite une catégorie pour chaque membre.</p>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button variant="outline" onClick={() => void createDefaultRoles()}>Créer les 3 catégories de base</Button>
              <Button onClick={() => { setTab('roles'); openRole(); }} className="gap-2"><Plus className="w-4 h-4" /> Catégorie personnalisée</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="members" className="gap-2"><Users className="w-4 h-4" /> Membres ({members.length})</TabsTrigger>
          <TabsTrigger value="roles" className="gap-2"><Tags className="w-4 h-4" /> Catégories ({roles.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="members" className="mt-4">
          {loading ? (
            <div className="flex justify-center py-12"><div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>
          ) : members.length === 0 ? (
            <Card className="border-dashed rounded-xl">
              <CardContent className="flex flex-col items-center py-12 text-center">
                <Users className="w-12 h-12 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">Aucun membre dans votre équipe</p>
                <Button onClick={openInvite} variant="outline" className="mt-4 gap-2" disabled={roles.length === 0}><UserPlus className="w-4 h-4" /> Inviter un membre</Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {members.map(member => (
                <Card key={member.id} className="rounded-xl border-0 shadow-md">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0"><Mail className="w-5 h-5 text-primary" /></div>
                        <div className="min-w-0">
                          <p className="font-medium break-all">{member.memberEmail}</p>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            <Badge variant="secondary">{roleLabel(member)}</Badge>
                            {member.isActive ? <Badge className="bg-primary/20 text-primary border-0 text-xs">Actif</Badge> : <Badge variant="outline" className="text-xs">Désactivé</Badge>}
                            {!member.roleId && <Badge variant="outline" className="text-xs">Sans catégorie</Badge>}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0">
                        <Button variant="ghost" size="sm" className="gap-2" aria-label="Renvoyer l'email" disabled={resendingId === member.id}
                          onClick={async () => { setResendingId(member.id); await resendConnectionEmail(member); setResendingId(null); }}>
                          <Mail className="w-4 h-4" /><span className="hidden sm:inline">Renvoyer email</span>
                        </Button>
                        <Button variant="ghost" size="sm" aria-label="Modifier le membre" onClick={() => setEditMember({ ...member })}><Edit className="w-4 h-4" /></Button>
                        <Button variant="ghost" size="sm" aria-label="Retirer le membre" className="text-destructive" onClick={() => { if (confirm(`Retirer ${member.memberEmail} de l'équipe ?`)) void removeMember(member.id); }}><Trash2 className="w-4 h-4" /></Button>
                      </div>
                    </div>
                    <AccessChips permissions={member.permissions} />
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="roles" className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2 justify-end">
            {roles.length > 0 && roles.length < 3 && <Button variant="outline" onClick={() => void createDefaultRoles()}>Ajouter les catégories de base</Button>}
            <Button onClick={() => openRole()} className="gap-2"><Plus className="w-4 h-4" /> Nouvelle catégorie</Button>
          </div>
          {roles.length === 0 ? (
            <Card className="border-dashed rounded-xl"><CardContent className="py-10 text-center text-muted-foreground">Aucune catégorie pour le moment.</CardContent></Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {roles.map(role => {
                const sum = permissionSummary(role.permissions);
                return (
                  <Card key={role.id} className="rounded-xl border-0 shadow-md">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="font-semibold break-words flex items-center gap-2"><Shield className="w-4 h-4 text-primary shrink-0" />{role.name}</h2>
                          {role.description && <p className="text-sm text-muted-foreground break-words">{role.description}</p>}
                          <p className="text-xs text-muted-foreground mt-1">{membersOf(role.id)} membre(s) · {sum.write} en modification · {sum.read} en lecture · {sum.none} sans accès</p>
                        </div>
                        <div className="flex shrink-0">
                          <Button variant="ghost" size="sm" aria-label={`Modifier ${role.name}`} onClick={() => openRole(role)}><Edit className="w-4 h-4" /></Button>
                          <Button variant="ghost" size="sm" aria-label={`Supprimer ${role.name}`} className="text-destructive" onClick={() => void handleDeleteRole(role)}><Trash2 className="w-4 h-4" /></Button>
                        </div>
                      </div>
                      <AccessChips permissions={role.permissions} />
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Invite member */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><UserPlus className="w-5 h-5" /> Ajouter un membre</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="invite-email">Email du membre *</Label>
              <Input id="invite-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="collaborateur@email.com" />
            </div>
            <div className="space-y-2">
              <Label>Catégorie *</Label>
              <Select value={inviteRoleId} onValueChange={setInviteRoleId}>
                <SelectTrigger aria-label="Catégorie du membre"><SelectValue placeholder="Choisissez une catégorie" /></SelectTrigger>
                <SelectContent>{roles.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
              </Select>
              {roleById(inviteRoleId) && (
                <div className="rounded-xl bg-muted/40 p-3 space-y-2">
                  <p className="text-xs text-muted-foreground">Accès donnés par cette catégorie :</p>
                  <AccessChips permissions={roleById(inviteRoleId)!.permissions} />
                </div>
              )}
              <button type="button" className="text-xs text-primary hover:underline" onClick={() => { setShowAdd(false); setTab('roles'); openRole(); }}>
                + Créer une nouvelle catégorie
              </button>
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowAdd(false)}>Annuler</Button>
              <Button className="flex-1" onClick={handleAdd} disabled={saving || !inviteRoleId}>Ajouter</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit member */}
      <Dialog open={!!editMember} onOpenChange={open => { if (!open) setEditMember(null); }}>
        <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle className="flex items-center gap-2 break-all"><Shield className="w-5 h-5 shrink-0" /> {editMember?.memberEmail}</DialogTitle></DialogHeader>
          {editMember && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label htmlFor="member-active">Membre actif</Label>
                <Switch id="member-active" checked={editMember.isActive} onCheckedChange={v => setEditMember({ ...editMember, isActive: v })} />
              </div>
              <div className="space-y-2">
                <Label>Catégorie</Label>
                <Select value={editMember.roleId || ''} onValueChange={v => setEditMember({ ...editMember, roleId: v })}>
                  <SelectTrigger aria-label="Catégorie du membre"><SelectValue placeholder="Choisissez une catégorie" /></SelectTrigger>
                  <SelectContent>{roles.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
                </Select>
                <AccessChips permissions={roleById(editMember.roleId)?.permissions || editMember.permissions} />
                <p className="text-xs text-muted-foreground">Pour changer les accès, modifiez la catégorie : tous ses membres sont mis à jour.</p>
              </div>
              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1" onClick={() => setEditMember(null)}>Annuler</Button>
                <Button className="flex-1" onClick={handleUpdateMember}><CheckCircle2 className="w-4 h-4 mr-2" /> Enregistrer</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Create / edit category */}
      <Dialog open={!!roleDraft} onOpenChange={open => { if (!open) setRoleDraft(null); }}>
        <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Tags className="w-5 h-5" /> {roleDraft?.id ? 'Modifier la catégorie' : 'Nouvelle catégorie'}</DialogTitle></DialogHeader>
          {roleDraft && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="role-name">Nom de la catégorie *</Label>
                <Input id="role-name" value={roleDraft.name} maxLength={40} placeholder="Ex. Comptable, Caissier, Gestionnaire…" onChange={e => setRoleDraft({ ...roleDraft, name: e.target.value })} aria-invalid={!!roleError} />
                {roleError && <p className="text-sm text-destructive">{roleError}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="role-desc">Description</Label>
                <Textarea id="role-desc" rows={2} value={roleDraft.description} onChange={e => setRoleDraft({ ...roleDraft, description: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2"><Shield className="w-4 h-4" /> Accès de la catégorie</Label>
                <div className="flex flex-wrap gap-2">
                  {PERMISSION_LEVELS.map(l => (
                    <Button key={l.value} type="button" size="sm" variant="outline" className="text-xs"
                      onClick={() => setRoleDraft({ ...roleDraft, permissions: normalizePermissions(Object.fromEntries(FEATURES.map(f => [f.key, l.value]))) })}>
                      Tout en « {l.label} »
                    </Button>
                  ))}
                </div>
                <PermissionGrid value={roleDraft.permissions} onChange={permissions => setRoleDraft({ ...roleDraft, permissions })} />
              </div>
              {roleDraft.id && membersOf(roleDraft.id) > 0 && (
                <p className="text-xs text-muted-foreground">{membersOf(roleDraft.id)} membre(s) recevront automatiquement ces nouveaux accès.</p>
              )}
              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1" onClick={() => setRoleDraft(null)}>Annuler</Button>
                <Button className="flex-1" onClick={handleSaveRole} disabled={saving}>Enregistrer</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
