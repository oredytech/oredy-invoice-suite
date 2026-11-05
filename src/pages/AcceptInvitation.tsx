import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { toast } from 'sonner';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';
import facelctLogo from '@/assets/facelect-logo.png';

export default function AcceptInvitation() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useOfflineAuth();
  const token = searchParams.get('token');
  const [status, setStatus] = useState<'loading' | 'found' | 'accepted' | 'error' | 'not_found'>('loading');
  const [invitation, setInvitation] = useState<any>(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    if (!token) {
      setStatus('not_found');
      return;
    }

    const fetchInvitation = async () => {
      const { data, error } = await supabase
        .from('team_members')
        .select('*')
        .eq('invitation_token', token)
        .eq('invitation_accepted', false)
        .single();

      if (error || !data) {
        setStatus('not_found');
        return;
      }

      setInvitation(data);
      setStatus('found');
    };

    fetchInvitation();
  }, [token]);

  const handleAccept = async () => {
    if (!user || !invitation) return;

    setAccepting(true);
    try {
      const { error } = await supabase
        .from('team_members')
        .update({
          member_user_id: user.id,
          invitation_accepted: true,
          accepted_at: new Date().toISOString(),
          is_active: true,
        })
        .eq('id', invitation.id);

      if (error) throw error;

      setStatus('accepted');
      toast.success('Invitation acceptée !');
      setTimeout(() => navigate('/'), 2000);
    } catch (err) {
      console.error('Error accepting invitation:', err);
      toast.error("Erreur lors de l'acceptation");
      setStatus('error');
    } finally {
      setAccepting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-facelect-gradient p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-facelect-blue to-facelect-green shadow-lg">
              <img src={facelctLogo} alt="FACELECT" className="w-12 h-12 object-contain" />
            </div>
          </div>
          <h1 className="text-2xl font-semibold leading-none break-words">Invitation d'équipe FACELECT</h1>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          {status === 'loading' && (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              <p className="text-muted-foreground">Vérification de l'invitation...</p>
            </div>
          )}

          {status === 'found' && (
            <div className="space-y-4">
              <p className="text-muted-foreground">
                Vous avez été invité à rejoindre une équipe sur FACELECT.
              </p>
              <div className="bg-muted rounded-lg p-4 text-sm">
                <p><strong>Rôle :</strong> {invitation?.role}</p>
                <p><strong>Email :</strong> {invitation?.member_email}</p>
              </div>
              {!user ? (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Connectez-vous ou créez un compte pour accepter l'invitation.
                  </p>
                  <Button onClick={() => navigate('/login')} className="w-full btn-facelect">
                    Se connecter
                  </Button>
                </div>
              ) : (
                <Button onClick={handleAccept} disabled={accepting} className="w-full btn-facelect">
                  {accepting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Accepter l'invitation
                </Button>
              )}
            </div>
          )}

          {status === 'accepted' && (
            <div className="flex flex-col items-center gap-3">
              <CheckCircle className="w-12 h-12 text-green-500" />
              <p className="text-green-600 font-medium">Invitation acceptée avec succès !</p>
              <p className="text-sm text-muted-foreground">Redirection en cours...</p>
            </div>
          )}

          {(status === 'not_found' || status === 'error') && (
            <div className="flex flex-col items-center gap-3">
              <XCircle className="w-12 h-12 text-destructive" />
              <p className="text-destructive font-medium">
                {status === 'not_found' ? 'Invitation non trouvée ou déjà acceptée.' : "Erreur lors de l'acceptation."}
              </p>
              <Button variant="outline" onClick={() => navigate('/login')}>
                Retour à la connexion
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
