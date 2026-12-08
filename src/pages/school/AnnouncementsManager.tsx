import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useAnnouncements } from '@/hooks/useAnnouncements';
import { Plus, Trash2, Megaphone, Send, Eye } from 'lucide-react';

const AUDIENCES = [
  { value: 'all', label: 'Tous' },
  { value: 'parents', label: 'Parents' },
  { value: 'teachers', label: 'Enseignants' },
  { value: 'staff', label: 'Personnel' },
];

const PRIORITIES = [
  { value: 'low', label: 'Basse', color: 'bg-muted' },
  { value: 'normal', label: 'Normale', color: 'bg-primary/20' },
  { value: 'high', label: 'Haute', color: 'bg-orange-500/20' },
  { value: 'urgent', label: 'Urgente', color: 'bg-destructive/20' },
];

export default function AnnouncementsManager() {
  const { announcements, loading, create, remove, publish } = useAnnouncements();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [audience, setAudience] = useState('all');
  const [priority, setPriority] = useState('normal');

  const handleCreate = async () => {
    if (!title || !content) return;
    await create({ title, content, target_audience: audience, priority, is_published: false });
    setTitle(''); setContent(''); setAudience('all'); setPriority('normal');
    setOpen(false);
  };

  const getAudienceLabel = (v: string) => AUDIENCES.find(a => a.value === v)?.label || v;
  const getPriorityInfo = (v: string) => PRIORITIES.find(p => p.value === v) || PRIORITIES[1];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2"><EmojiIcon e="📢" className="h-7 w-7 text-primary" />Annonces & Communication</h1>
          <p className="text-muted-foreground text-sm mt-1">Communiquez avec les parents, enseignants et le personnel</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button className="btn-facelect gap-2"><Plus className="w-4 h-4" /> Nouvelle annonce</Button></DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Nouvelle annonce</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div><Label>Titre</Label><Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Réunion des parents..." /></div>
              <div><Label>Contenu</Label><Textarea value={content} onChange={e => setContent(e.target.value)} rows={5} placeholder="Détails de l'annonce..." /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><Label>Destinataires</Label>
                  <Select value={audience} onValueChange={setAudience}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{AUDIENCES.map(a => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><Label>Priorité</Label>
                  <Select value={priority} onValueChange={setPriority}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <Button onClick={handleCreate} className="btn-facelect w-full">Créer l'annonce</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div>
      ) : announcements.length === 0 ? (
        <Card className="text-center py-12"><CardContent><Megaphone className="w-16 h-16 mx-auto text-muted-foreground mb-4" /><h3 className="text-lg font-semibold">Aucune annonce</h3></CardContent></Card>
      ) : (
        <div className="space-y-4">
          {announcements.map(a => {
            const priorityInfo = getPriorityInfo(a.priority);
            return (
              <Card key={a.id} className={`${priorityInfo.color} border-l-4 ${a.priority === 'urgent' ? 'border-l-destructive' : a.priority === 'high' ? 'border-l-orange-500' : 'border-l-primary'}`}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <CardTitle className="text-lg">{a.title}</CardTitle>
                    <div className="flex gap-2 items-center">
                      <Badge variant="outline">{getAudienceLabel(a.target_audience)}</Badge>
                      <Badge variant={a.is_published ? 'default' : 'secondary'}>{a.is_published ? 'Publiée' : 'Brouillon'}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm whitespace-pre-wrap">{a.content}</p>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                    <div className="flex gap-2">
                      {!a.is_published && (
                        <Button size="sm" variant="outline" onClick={() => publish(a.id)} className="gap-1"><Send className="w-3 h-3" /> Publier</Button>
                      )}
                      <Button size="sm" variant="destructive" onClick={() => remove(a.id)}><Trash2 className="w-3 h-3" /></Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
