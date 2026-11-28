import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin } from 'lucide-react';
import facelectLogo from '@/assets/facelect-logo.png';

export function SiteFooter() {
  return (
    <footer className="bg-foreground text-background">
      <div className="container mx-auto px-4 py-12">
        <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-8 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <img src={facelectLogo} alt="FACELECT" className="w-8 h-8" />
              <span className="font-bold text-lg">FACELECT</span>
            </div>
            <p className="text-sm text-background/70">Facturation électronique tout-en-un, conçue pour l'Afrique. Multi-devises, multi-secteurs, 100% hors ligne.</p>
          </div>
          <div>
            <h4 className="font-semibold text-sm mb-3">Liens</h4>
            <ul className="space-y-2 text-sm text-background/70">
              <li><Link to="/welcome#features" className="hover:text-background">Fonctionnalités</Link></li>
              <li><Link to="/boutique" className="hover:text-background">FACELECT Boutique</Link></li>
              <li><Link to="/logements" className="hover:text-background">Logements à louer</Link></li>
              <li><Link to="/guide" className="hover:text-background">Guide d’utilisation</Link></li>
              <li><Link to="/pour/bailleurs" className="hover:text-background">Pour les bailleurs</Link></li>
              <li><Link to="/pour/ecoles" className="hover:text-background">Pour les écoles</Link></li>
              <li><Link to="/pour/commercants" className="hover:text-background">Pour les commerçants</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-sm mb-3">Compte & légal</h4>
            <ul className="space-y-2 text-sm text-background/70">
              <li><Link to="/login" className="hover:text-background">Connexion</Link></li>
              <li><Link to="/signup" className="hover:text-background">Inscription</Link></li>
              <li><Link to="/confidentialite" className="hover:text-background">Politique de confidentialité</Link></li>
              <li><Link to="/conditions" className="hover:text-background">Conditions d’utilisation</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-sm mb-3">Contact</h4>
            <ul className="space-y-2 text-sm text-background/70">
              <li><a href="tel:+243996886079" className="flex items-center gap-2 hover:text-background"><Phone className="h-4 w-4" />+243 996 886 079</a></li>
              <li><a href="mailto:contact@facelect.com" className="flex items-center gap-2 hover:text-background"><Mail className="h-4 w-4" />contact@facelect.com</a></li>
              <li className="flex items-start gap-2"><MapPin className="h-4 w-4 mt-0.5" />Ville de Goma, Nord-Kivu, RDC</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-background/20 pt-6 space-y-1 text-xs text-background/70 text-center md:text-left">
          <p>Porté par <strong className="text-background">OREDY TECHNOLOGIES</strong> (structure mère : ETS FABROM) · RCCM : CD/KNM/RCCM/26-A-02595 · ID NAT : 01-G4701-N00001R</p>
          <p>© {new Date().getFullYear()} FACELECT — Facture Électronique. Tous droits réservés.</p>
        </div>
      </div>
    </footer>
  );
}
