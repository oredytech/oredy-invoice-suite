## Plan d'implémentation

### 1. Secteurs d'activité
- Ajouter colonne `sector` à la table `profiles`
- Définir les secteurs : École, Entreprise, Église, Université, ONG, Hôpital
- Chaque secteur a des fonctionnalités visibles/masquées :
  - **École** : Élèves (clients), Bulletins (documents), Inscriptions, Frais scolaires
  - **Entreprise** : Clients, Factures, Stock, Contrats, Dettes, Abonnements
  - **Église** : Membres, Dîmes/Offrandes, Rapports, Contrats
  - **Université** : Étudiants, Frais académiques, Documents, Rapports
  - **ONG** : Partenaires, Projets, Rapports, Contrats
  - **Hôpital** : Patients, Factures, Stock, Rapports
- Ajouter sélecteur de secteur sur la page d'inscription
- Adapter la navigation selon le secteur choisi

### 2. Invitations par email
- Vérifier si un domaine email est configuré
- Créer un template d'invitation email
- Quand un membre est ajouté, envoyer l'email d'invitation avec un lien
- Page d'acceptation d'invitation

### 3. Contrôle d'accès dans l'interface
- Créer un hook `usePermissions` pour vérifier les droits
- Dans chaque page, masquer/griser les boutons selon les permissions
- Boutons de modification grisés si "lecture seule"
- Pages entières masquées si "aucun accès"
