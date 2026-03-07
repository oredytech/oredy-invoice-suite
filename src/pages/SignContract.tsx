import { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { CheckCircle2, FileText, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import SignaturePad from '@/components/contracts/SignaturePad';

export default function SignContract() {
  const { contractId } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  
  const [contract, setContract] = useState<any>(null);
  const [signatory, setSignatory] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [signed, setSigned] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      if (!contractId || !token) {
        setError('Lien de signature invalide');
        setLoading(false);
        return;
      }

      try {
        // Fetch contract
        const { data: contractData, error: cError } = await supabase
          .from('contracts')
          .select('*')
          .eq('id', contractId)
          .single();
        
        if (cError || !contractData) {
          setError('Contrat introuvable');
          setLoading(false);
          return;
        }
        setContract(contractData);

        // Fetch signatory by token
        const { data: sigData, error: sError } = await supabase
          .from('contract_signatories')
          .select('*')
          .eq('contract_id', contractId)
          .eq('signing_token', token)
          .single();

        if (sError || !sigData) {
          setError('Lien de signature invalide ou expiré');
          setLoading(false);
          return;
        }

        setSignatory(sigData);
        if (sigData.status === 'signed') setSigned(true);
      } catch (err) {
        setError('Erreur de chargement');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [contractId, token]);

  const handleSign = async (signatureData: string) => {
    if (!signatory) return;
    try {
      const { error } = await supabase
        .from('contract_signatories')
        .update({
          signature_data: signatureData,
          signed_at: new Date().toISOString(),
          status: 'signed',
        })
        .eq('id', signatory.id)
        .eq('signing_token', token);

      if (error) throw error;
      setSigned(true);
      toast.success('Contrat signé avec succès !');
    } catch (err) {
      console.error('Error signing:', err);
      toast.error('Erreur lors de la signature');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 to-secondary/5">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 to-secondary/5 p-4">
        <Card className="max-w-md w-full border-0 shadow-xl">
          <CardContent className="flex flex-col items-center py-12">
            <AlertCircle className="w-16 h-16 text-destructive mb-4" />
            <p className="text-lg font-semibold mb-2">Erreur</p>
            <p className="text-muted-foreground text-center">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (signed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 to-secondary/5 p-4">
        <Card className="max-w-md w-full border-0 shadow-xl">
          <CardContent className="flex flex-col items-center py-12">
            <CheckCircle2 className="w-16 h-16 text-green-500 mb-4" />
            <p className="text-xl font-bold mb-2">Contrat signé !</p>
            <p className="text-muted-foreground text-center">
              Merci {signatory?.name}, votre signature a été enregistrée.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 to-secondary/5 p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <Card className="border-0 shadow-xl">
          <CardHeader className="bg-gradient-to-r from-primary/10 to-secondary/10">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-2xl flex items-center gap-3">
                  <FileText className="w-6 h-6 text-primary" />
                  {contract?.title}
                </CardTitle>
                <p className="text-muted-foreground mt-1">
                  Signataire : <span className="font-semibold">{signatory?.name}</span> ({signatory?.role})
                </p>
              </div>
              <Badge className="bg-amber-500/20 text-amber-700 border-0">En attente de signature</Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="bg-muted/30 rounded-xl p-6 mb-6 whitespace-pre-wrap font-mono text-sm leading-relaxed max-h-[50vh] overflow-auto">
              {contract?.content || 'Aucun contenu'}
            </div>

            <div className="border-t pt-6">
              <h3 className="text-lg font-semibold mb-4">Votre signature</h3>
              <SignaturePad onSign={handleSign} />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
