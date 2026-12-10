import { PhoneInput } from '@/components/common/PhoneInput';
import { EmojiIcon } from '@/components/common/EmojiIcon';
import { ALL_CURRENCIES, CURRENCY_CONFIG } from '@/types/invoice';
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTeachers } from '@/hooks/useTeachers';
import { useSubjects } from '@/hooks/useSubjects';
import { Plus, Trash2, GraduationCap, DollarSign, Phone, Mail } from 'lucide-react';

export default function TeachersManager() {
  const { teachers, payments, loading, create, update, remove, addPayment, fetchPayments } = useTeachers();
  const { subjects } = useSubjects();
  const [open, setOpen] = useState(false);
  const [payOpen, setPayOpen] = useState<string | null>(null);
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', phone: '', subject_id: '', salary_amount: '0', salary_currency: 'USD', hire_date: '' });
  const [payForm, setPayForm] = useState({ amount: '', currency: 'USD', payment_date: new Date().toISOString().split('T')[0], period: '', payment_method: '', notes: '' });

  const handleCreate = async () => {
    if (!form.first_name || !form.last_name) return;
    await create({
      first_name: form.first_name, last_name: form.last_name,
      email: form.email || null, phone: form.phone || null, address: null,
      subject_id: form.subject_id || null,
      salary_amount: parseFloat(form.salary_amount) || 0,
      salary_currency: form.salary_currency,
      hire_date: form.hire_date || null,
      is_active: true, notes: null
    });
    setForm({ first_name: '', last_name: '', email: '', phone: '', subject_id: '', salary_amount: '0', salary_currency: 'USD', hire_date: '' });
    setOpen(false);
  };

  const handlePay = async (teacherId: string) => {
    if (!payForm.amount) return;
    await addPayment({
      teacher_id: teacherId,
      amount: parseFloat(payForm.amount),
      currency: payForm.currency,
      payment_date: payForm.payment_date,
      period: payForm.period || null,
      payment_method: payForm.payment_method || null,
      notes: payForm.notes || null
    });
    setPayForm({ amount: '', currency: 'USD', payment_date: new Date().toISOString().split('T')[0], period: '', payment_method: '', notes: '' });
    setPayOpen(null);
  };

  const getSubjectName = (id: string | null) => subjects.find(s => s.id === id)?.name || '-';

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2"><EmojiIcon e="👨‍🏫" className="h-7 w-7 text-primary" />Enseignants</h1>
          <p className="text-muted-foreground text-sm mt-1">Gérez les enseignants et leurs paiements</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button className="btn-facelect gap-2"><Plus className="w-4 h-4" /> Enseignant</Button></DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Nouvel enseignant</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><Label>Prénom</Label><Input value={form.first_name} onChange={e => setForm({ ...form, first_name: e.target.value })} /></div>
                <div><Label>Nom</Label><Input value={form.last_name} onChange={e => setForm({ ...form, last_name: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><Label>Email</Label><Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
                <div><Label>Téléphone</Label><PhoneInput value={form.phone} onValueChange={v => setForm({ ...form, phone: v })} /></div>
              </div>
              <div>
                <Label>Matière</Label>
                <Select value={form.subject_id} onValueChange={v => setForm({ ...form, subject_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Choisir" /></SelectTrigger>
                  <SelectContent>{subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div><Label>Salaire</Label><Input type="number" value={form.salary_amount} onChange={e => setForm({ ...form, salary_amount: e.target.value })} /></div>
                <div><Label>Devise</Label>
                  <Select value={form.salary_currency} onValueChange={v => setForm({ ...form, salary_currency: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent className="max-h-72">{ALL_CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>{c} — {CURRENCY_CONFIG[c].symbol}</SelectItem>
                  ))}</SelectContent>
                  </Select>
                </div>
                <div><Label>Date embauche</Label><Input type="date" value={form.hire_date} onChange={e => setForm({ ...form, hire_date: e.target.value })} /></div>
              </div>
              <Button onClick={handleCreate} className="btn-facelect w-full">Ajouter</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div>
      ) : teachers.length === 0 ? (
        <Card className="text-center py-12"><CardContent><GraduationCap className="w-16 h-16 mx-auto text-muted-foreground mb-4" /><h3 className="text-lg font-semibold">Aucun enseignant</h3></CardContent></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teachers.map(t => (
            <Card key={t.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{t.first_name} {t.last_name}</CardTitle>
                  <Badge variant={t.is_active ? 'default' : 'secondary'}>{t.is_active ? 'Actif' : 'Inactif'}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{getSubjectName(t.subject_id)}</p>
              </CardHeader>
              <CardContent className="space-y-2">
                {t.email && <div className="flex items-center gap-2 text-sm"><Mail className="w-3 h-3" />{t.email}</div>}
                {t.phone && <div className="flex items-center gap-2 text-sm"><Phone className="w-3 h-3" />{t.phone}</div>}
                <div className="flex items-center gap-2 text-sm font-semibold"><DollarSign className="w-3 h-3" />{t.salary_amount} {t.salary_currency}/mois</div>
                <div className="flex gap-2 pt-2">
                  <Dialog open={payOpen === t.id} onOpenChange={o => { setPayOpen(o ? t.id : null); if (o) fetchPayments(t.id); }}>
                    <DialogTrigger asChild><Button size="sm" variant="outline" className="gap-1 flex-1"><DollarSign className="w-3 h-3" /> Payer</Button></DialogTrigger>
                    <DialogContent>
                      <DialogHeader><DialogTitle>Paiement - {t.first_name} {t.last_name}</DialogTitle></DialogHeader>
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div><Label>Montant</Label><Input type="number" value={payForm.amount} onChange={e => setPayForm({ ...payForm, amount: e.target.value })} placeholder={String(t.salary_amount)} /></div>
                          <div><Label>Devise</Label>
                            <Select value={payForm.currency} onValueChange={v => setPayForm({ ...payForm, currency: v })}>
                              <SelectTrigger><SelectValue /></SelectTrigger>
                              <SelectContent className="max-h-72">{ALL_CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>{c} — {CURRENCY_CONFIG[c].symbol}</SelectItem>
                  ))}</SelectContent>
                            </Select>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div><Label>Date</Label><Input type="date" value={payForm.payment_date} onChange={e => setPayForm({ ...payForm, payment_date: e.target.value })} /></div>
                          <div><Label>Période</Label><Input value={payForm.period} onChange={e => setPayForm({ ...payForm, period: e.target.value })} placeholder="Janvier 2026" /></div>
                        </div>
                        <div><Label>Méthode</Label><Input value={payForm.payment_method} onChange={e => setPayForm({ ...payForm, payment_method: e.target.value })} placeholder="Virement, espèces..." /></div>
                        <Button onClick={() => handlePay(t.id)} className="btn-facelect w-full">Enregistrer le paiement</Button>
                        {payments.length > 0 && (
                          <div className="border-t pt-3 mt-3">
                            <h4 className="text-sm font-semibold mb-2">Historique des paiements</h4>
                            <div className="space-y-1 max-h-40 overflow-y-auto">
                              {payments.filter(p => p.teacher_id === t.id).map(p => (
                                <div key={p.id} className="flex justify-between text-sm">
                                  <span>{new Date(p.payment_date).toLocaleDateString('fr-FR')} {p.period && `(${p.period})`}</span>
                                  <span className="font-semibold">{p.amount} {p.currency}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </DialogContent>
                  </Dialog>
                  <Button size="sm" variant="destructive" onClick={() => remove(t.id)}><Trash2 className="w-3 h-3" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
