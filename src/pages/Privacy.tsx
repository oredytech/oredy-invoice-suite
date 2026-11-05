import { LegalPage } from '@/components/public/LegalPage';

export default function Privacy() {
  return (
    <LegalPage
      title="Politique de confidentialité"
      sections={[
        { h: '1. Responsable', p: 'FACELECT est édité par OREDY TECHNOLOGIES (structure mère : ETS FABROM), Ville de Goma, Nord-Kivu, RDC. Contact : contact@facelect.com, +243 996 886 079.' },
        { h: '2. Données collectées', p: 'Adresse email, informations de votre entreprise, clients, documents, paiements, biens et baux que vous enregistrez, ainsi que les numéros Mobile Money utilisés pour les paiements et transferts.' },
        { h: '3. Utilisation', p: 'Ces données servent uniquement à faire fonctionner FACELECT : créer vos documents, envoyer vos rappels, traiter vos paiements et vous assister. Nous ne vendons pas vos données.' },
        { h: '4. Partage', p: 'Les paiements Mobile Money passent par notre partenaire pawaPay. Les emails sont envoyés via notre prestataire d’envoi. Ces partenaires ne reçoivent que les informations nécessaires.' },
        { h: '5. Stockage et sécurité', p: 'Vos données sont stockées sur votre appareil et sur des serveurs sécurisés. L’accès est protégé par votre mot de passe. Les fichiers PDF partagés sont supprimés après 7 jours.' },
        { h: '6. Vos droits', p: 'Vous pouvez consulter, corriger ou supprimer vos données à tout moment, ou demander la suppression de votre compte en écrivant à contact@facelect.com.' },
      ]}
    />
  );
}
