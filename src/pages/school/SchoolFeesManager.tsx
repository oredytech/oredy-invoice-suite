import { EmojiIcon } from '@/components/common/EmojiIcon';
import { ALL_CURRENCIES, CURRENCY_CONFIG } from '@/types/invoice';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useSchoolFees } from '@/hooks/useSchoolFees';
import { useSchoolYears } from '@/hooks/useSchoolYears';
import { useClients } from '@/hooks/useClients';
import { Plus, Trash2, DollarSign, Receipt } from 'lucide-react';

export default function SchoolFeesManager() {
  const { activeYear, schoolYears } = useSchoolYears();
  const [selectedYear, setSelectedYear] = useState('');
  const { feeTypes, payments, loading, createFeeType, removeFeeType, addPayment, fetchPayments } = useSchoolFees(selectedYear || undefined);
  const { clients } = useClients();

  const [feeOpen, setFeeOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [feeName, setFeeName] = useState('');
  const [feeAmount, setFeeAmount] = useState('');
  const [feeCurrency, setFeeCurrency] = useState('USD');
  const [feeDesc, setFeeDesc] = useState('');

  const [payStudent, setPayStudent] = useState('');
  const [payFeeType, setPayFeeType] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(new Date().toISOString().split('T')[0]);
  const [payMethod, setPayMethod] = useState('');

  useEffect(() => { if (activeYear) setSelectedYear(activeYear.id); }, [activeYear]);
  useEffect(() => { if (selectedYear) fetchPayments(); }, [selectedYear]);

  const handleCreateFee = async () => {
    if (!feeName || !feeAmount || !selectedYear) return;
    await createFeeType({ name: feeName, amount: parseFloat(feeAmount), currency: feeCurrency, description: feeDesc || null, is_mandatory: true, school_year_id: selectedYear });
    setFeeName(''); setFeeAmount(''); setFeeDesc(''); setFeeOpen(false);
  };

  const handleAddPayment = async () => {
    if (!payStudent || !payFeeType || !payAmount || !selectedYear) return;
    await addPayment({ student_id: payStudent, fee_type_id: payFeeType, school_year_id: selectedYear, amount_paid: parseFloat(payAmount), payment_date: payDate, payment_method: payMethod || null, receipt_number: `REC-${Date.now()}`, notes: null });
    setPayStudent(''); setPayFeeType(''); setPayAmount(''); setPayOpen(false);
  };

  const getStudentName = (id: string) => clients.find(c => c.id === id)?.name || 'Inconnu';
  const getFeeTypeName = (id: string) => feeTypes.find(f => f.id === id)?.name || 'Inconnu';

  const getStudentPaymentTotal = (studentId: string) => payments.filter(p => p.student_id === studentId).reduce((s, p) => s + p.amount_paid, 0);
  const getTotalFees = () => feeTypes.reduce((s, f) => s + f.amount, 0);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2"><EmojiIcon e="💰" className="h-7 w-7 text-primary" />Frais Scolaires</h1>
          <p className="text-muted-foreground text-sm mt-1">Gérez les types de frais et les paiements</p>
        </div>
        <div className="flex gap-2 items-center">
          <Select value={selectedYear} onValueChange={setSelectedYear}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="Année" /></SelectTrigger>
            <SelectContent>{schoolYears.map(y => <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <Tabs defaultValue="fees" className="space-y-4">
        <TabsList>
          <TabsTrigger value="fees">Types de frais</TabsTrigger>
          <TabsTrigger value="payments">Paiements</TabsTrigger>
        </TabsList>

        <TabsContent value="fees" className="space-y-4">
          <div className="flex justify-end">
            <Dialog open={feeOpen} onOpenChange={setFeeOpen}>
              <DialogTrigger asChild><Button className="btn-facelect gap-2"><Plus className="w-4 h-4" /> Type de frais</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Nouveau type de frais</DialogTitle></DialogHeader>
                <div className="space-y-4">
                  <div><Label>Nom</Label><Input value={feeName} onChange={e => setFeeName(e.target.value)} placeholder="Minerval, Uniforme, Transport..." /></div>
                  <div className="grid grid-cols-2 gap-4">
                    <div><Label>Montant</Label><Input type="number" value={feeAmount} onChange={e => setFeeAmount(e.target.value)} /></div>
                    <div><Label>Devise</Label>
                      <Select value={feeCurrency} onValueChange={setFeeCurrency}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent className="max-h-72">{ALL_CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>{c} — {CURRENCY_CONFIG[c].symbol}</SelectItem>
                  ))}</SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div><Label>Description</Label><Input value={feeDesc} onChange={e => setFeeDesc(e.target.value)} /></div>
                  <Button onClick={handleCreateFee} className="btn-facelect w-full">Créer</Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {feeTypes.length === 0 ? (
            <Card className="text-center py-12"><CardContent><DollarSign className="w-16 h-16 mx-auto text-muted-foreground mb-4" /><h3 className="text-lg font-semibold">Aucun type de frais</h3></CardContent></Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {feeTypes.map(f => (
                <Card key={f.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">{f.name}</CardTitle>
                      <Button size="icon" variant="ghost" onClick={() => removeFeeType(f.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold">{f.amount} {f.currency}</p>
                    {f.description && <p className="text-sm text-muted-foreground mt-1">{f.description}</p>}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="payments" className="space-y-4">
          <div className="flex justify-end">
            <Dialog open={payOpen} onOpenChange={setPayOpen}>
              <DialogTrigger asChild><Button className="btn-facelect gap-2"><Plus className="w-4 h-4" /> Enregistrer un paiement</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Enregistrer un paiement</DialogTitle></DialogHeader>
                <div className="space-y-4">
                  <div><Label>Élève</Label>
                    <Select value={payStudent} onValueChange={setPayStudent}>
                      <SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger>
                      <SelectContent>{clients.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div><Label>Type de frais</Label>
                    <Select value={payFeeType} onValueChange={v => { setPayFeeType(v); const ft = feeTypes.find(f => f.id === v); if (ft) setPayAmount(String(ft.amount)); }}>
                      <SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger>
                      <SelectContent>{feeTypes.map(f => <SelectItem key={f.id} value={f.id}>{f.name} ({f.amount} {f.currency})</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div><Label>Montant payé</Label><Input type="number" value={payAmount} onChange={e => setPayAmount(e.target.value)} /></div>
                    <div><Label>Date</Label><Input type="date" value={payDate} onChange={e => setPayDate(e.target.value)} /></div>
                  </div>
                  <div><Label>Méthode</Label><Input value={payMethod} onChange={e => setPayMethod(e.target.value)} placeholder="Espèces, virement, mobile money..." /></div>
                  <Button onClick={handleAddPayment} className="btn-facelect w-full">Enregistrer</Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {payments.length === 0 ? (
            <Card className="text-center py-12"><CardContent><Receipt className="w-16 h-16 mx-auto text-muted-foreground mb-4" /><h3 className="text-lg font-semibold">Aucun paiement</h3></CardContent></Card>
          ) : (
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Élève</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Montant</TableHead>
                    <TableHead>Méthode</TableHead>
                    <TableHead>Reçu</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map(p => (
                    <TableRow key={p.id}>
                      <TableCell>{new Date(p.payment_date).toLocaleDateString('fr-FR')}</TableCell>
                      <TableCell>{getStudentName(p.student_id)}</TableCell>
                      <TableCell>{getFeeTypeName(p.fee_type_id)}</TableCell>
                      <TableCell className="text-right font-semibold">{p.amount_paid}</TableCell>
                      <TableCell>{p.payment_method || '-'}</TableCell>
                      <TableCell><Badge variant="outline">{p.receipt_number}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
