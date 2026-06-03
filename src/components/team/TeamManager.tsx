import { useState } from 'react';
import { useTeamMembers, FEATURES, PERMISSION_LEVELS, TeamMember } from '@/hooks/useTeamMembers';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { UserPlus, Users, Shield, Trash2, Edit, Mail, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

export default function TeamManager() {
  const { members, loading, addMember, updateMember, removeMember, resendConnectionEmail, refetch } = useTeamMembers();
  const [showAdd, setShowAdd] = useState(false);
  const [editMember, setEditMember] = useState<TeamMember | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('viewer');
  const [permissions, setPermissions] = useState<Record<string, string>>(
    Object.fromEntries(FEATURES.map(f => [f.key, 'read']))
  );

  const handleAdd = async () => {
    if (!email.trim()) return;
    await addMember(email.trim(), role, permissions);
    setEmail('');
    setRole('viewer');
    setPermissions(Object.fromEntries(FEATURES.map(f => [f.key, 'read'])));
    setShowAdd(false);
  };

  const handleUpdatePermissions = async () => {
    if (!editMember) return;
    await updateMember(editMember.id, { role: editMember.role, permissions: editMember.permissions, isActive: editMember.isActive });
    setEditMember(null);
  };

  const handleResendEmail = async (member: TeamMember) => {
    setResendingId(member.id);
    await resendConnectionEmail(member);
    setResendingId(null);
  };

  const applyRolePreset = (r: string) => {
    setRole(r);
    if (r === 'admin') {
      setPermissions(Object.fromEntries(FEATURES.map(f => [f.key, 'write'])));
    } else if (r === 'editor') {
      setPermissions(Object.fromEntries(FEATURES.map(f => [f.key, f.key === 'settings' || f.key === 'templates' ? 'read' : 'write'])));
    } else {
      setPermissions(Object.fromEntries(FEATURES.map(f => [f.key, f.key === 'settings' || f.key === 'templates' ? 'none' : 'read'])));
    }
  };

  const applyEditRolePreset = (r: string) => {
    if (!editMember) return;
    let newPerms: Record<string, string>;
    if (r === 'admin') {
      newPerms = Object.fromEntries(FEATURES.map(f => [f.key, 'write']));
    } else if (r === 'editor') {
      newPerms = Object.fromEntries(FEATURES.map(f => [f.key, f.key === 'settings' || f.key === 'templates' ? 'read' : 'write']));
    } else {
      newPerms = Object.fromEntries(FEATURES.map(f => [f.key, f.key === 'settings' || f.key === 'templates' ? 'none' : 'read']));
    }
    setEditMember({ ...editMember, role: r, permissions: newPerms });
  };

  const roleBadge = (role: string) => {
    const colors: Record<string, string> = {
      admin: 'bg-red-500/20 text-red-700 border-0',
      editor: 'bg-blue-500/20 text-blue-700 border-0',
      viewer: 'bg-gray-500/20 text-gray-700 border-0',
    };
    const labels: Record<string, string> = { admin: 'Admin', editor: 'Éditeur', viewer: 'Lecteur' };
    return <Badge className={colors[role] || colors.viewer}>{labels[role] || role}</Badge>;
  };

  const permColor = (level: string) => {
    if (level === 'write') return 'text-green-600';
    if (level === 'read') return 'text-amber-600';
    return 'text-destructive';
  };

  const permLabel = (level: string) => {
    if (level === 'write') return 'Écriture';
    if (level === 'read') return 'Lecture';
    return 'Aucun';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Users className="w-6 h-6 text-primary" />
          <div>
            <h2 className="text-xl font-bold">Gestion de l'équipe</h2>
            <p className="text-sm text-muted-foreground">Ajoutez des membres et gérez leurs droits d'accès</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={refetch} className="gap-2">
            <Users className="w-4 h-4" /> Actualiser
          </Button>
          <Button onClick={() => setShowAdd(true)} className="gap-2">
            <UserPlus className="w-4 h-4" /> Ajouter un membre
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : members.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <Users className="w-12 h-12 text-muted-foreground/50 mb-4" />
            <p className="text-muted-foreground">Aucun membre dans votre équipe</p>
            <p className="text-sm text-muted-foreground mt-1">Ajoutez des collaborateurs pour partager l'accès</p>
            <Button onClick={() => setShowAdd(true)} variant="outline" className="mt-4 gap-2">
              <UserPlus className="w-4 h-4" /> Inviter un membre
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {members.map(member => (
            <Card key={member.id} className="border-0 shadow-md">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Mail className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{member.memberEmail}</p>
                      <div className="flex items-center gap-2 mt-1">
                        {roleBadge(member.role)}
                        <Badge className="bg-primary/20 text-primary border-0 text-xs">Actif</Badge>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-2"
                      disabled={resendingId === member.id}
                      onClick={() => handleResendEmail(member)}
                    >
                      <Mail className="w-4 h-4" />
                      <span className="hidden sm:inline">Renvoyer email</span>
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setEditMember({ ...member })}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="sm" className="text-destructive" onClick={() => removeMember(member.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                {/* Quick permissions overview */}
                <div className="flex flex-wrap gap-2 mt-3">
                  {FEATURES.map(f => {
                    const level = member.permissions[f.key] || 'none';
                    if (level === 'none') return null;
                    return (
                      <span key={f.key} className={`text-xs px-2 py-0.5 rounded-full bg-muted ${permColor(level)}`}>
                        {f.icon} {f.label}: {permLabel(level)}
                      </span>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add Member Dialog */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="w-5 h-5" /> Ajouter un membre
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Email du membre *</Label>
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="collaborateur@email.com" />
            </div>
            <div className="space-y-2">
              <Label>Rôle prédéfini</Label>
              <Select value={role} onValueChange={applyRolePreset}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin (accès complet)</SelectItem>
                  <SelectItem value="editor">Éditeur (lecture + modification)</SelectItem>
                  <SelectItem value="viewer">Lecteur (lecture seule)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-2"><Shield className="w-4 h-4" /> Permissions granulaires</Label>
              <div className="border rounded-lg divide-y">
                {FEATURES.map(f => (
                  <div key={f.key} className="flex items-center justify-between p-3">
                    <span className="text-sm">{f.icon} {f.label}</span>
                    <Select value={permissions[f.key]} onValueChange={v => setPermissions(p => ({ ...p, [f.key]: v }))}>
                      <SelectTrigger className="w-44 h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PERMISSION_LEVELS.map(l => (
                          <SelectItem key={l.value} value={l.value}>
                            <span className={l.color}>{l.label}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowAdd(false)}>Annuler</Button>
              <Button className="flex-1" onClick={handleAdd}>Ajouter</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Member Dialog */}
      <Dialog open={!!editMember} onOpenChange={() => setEditMember(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5" /> Modifier les droits — {editMember?.memberEmail}
            </DialogTitle>
          </DialogHeader>
          {editMember && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label>Actif</Label>
                <Switch
                  checked={editMember.isActive}
                  onCheckedChange={v => setEditMember({ ...editMember, isActive: v })}
                />
              </div>
              <div className="space-y-2">
                <Label>Rôle prédéfini</Label>
                <Select value={editMember.role} onValueChange={applyEditRolePreset}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="editor">Éditeur</SelectItem>
                    <SelectItem value="viewer">Lecteur</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Permissions</Label>
                <div className="border rounded-lg divide-y">
                  {FEATURES.map(f => (
                    <div key={f.key} className="flex items-center justify-between p-3">
                      <span className="text-sm">{f.icon} {f.label}</span>
                      <Select
                        value={editMember.permissions[f.key] || 'none'}
                        onValueChange={v => setEditMember({
                          ...editMember,
                          permissions: { ...editMember.permissions, [f.key]: v }
                        })}
                      >
                        <SelectTrigger className="w-44 h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PERMISSION_LEVELS.map(l => (
                            <SelectItem key={l.value} value={l.value}>
                              <span className={l.color}>{l.label}</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1" onClick={() => setEditMember(null)}>Annuler</Button>
                <Button className="flex-1" onClick={handleUpdatePermissions}>
                  <CheckCircle2 className="w-4 h-4 mr-2" /> Enregistrer
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
