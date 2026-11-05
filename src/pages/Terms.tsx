import { LegalPage } from '@/components/public/LegalPage';

export default function Terms() {
  return (
    <LegalPage
      title="Conditions d’utilisation"
      sections={[
        { h: '1. Objet', p: 'Ces conditions encadrent l’utilisation de FACELECT, service de facturation, de paiement Mobile Money, de gestion locative et de gestion scolaire, édité par OREDY TECHNOLOGIES (structure mère : ETS FABROM), RCCM CD/KNM/RCCM/26-A-02595, ID NAT 01-G4701-N00001R.' },
        { h: '2. Compte', p: 'Vous êtes responsable de la confidentialité de votre mot de passe et de l’exactitude des informations que vous saisissez, notamment vos informations légales et fiscales.' },
        { h: '3. Paiements et transferts', p: 'Les paiements et transferts Mobile Money sont traités par pawaPay. Des frais de service sont affichés avant chaque opération. FACELECT n’est pas responsable des interruptions des réseaux Mobile Money.' },
        { h: '4. Usage interdit', p: 'Il est interdit d’utiliser FACELECT pour la fraude, le blanchiment d’argent ou toute activité illégale. Tout abus peut entraîner la suspension du compte.' },
        { h: '5. Contenus', p: 'Vous restez propriétaire de vos documents et données. Vous nous autorisez à les traiter uniquement pour fournir le service.' },
        { h: '6. Responsabilité', p: 'FACELECT est fourni tel quel. Vous restez responsable de la conformité fiscale et légale de vos documents.' },
        { h: '7. Contact', p: 'Pour toute question : contact@facelect.com ou +243 996 886 079.' },
      ]}
    />
  );
}
