 import { useState, useEffect } from 'react';
 import { Globe2 } from 'lucide-react';
 import { Language, INVOICE_TRANSLATIONS } from '@/types/invoice';
 import { Button } from '@/components/ui/button';
 import {
   DropdownMenu,
   DropdownMenuContent,
   DropdownMenuItem,
   DropdownMenuTrigger,
 } from '@/components/ui/dropdown-menu';
 import { getMetadata, setMetadata } from '@/lib/offlineDatabase';
import { setUiLanguage } from '@/i18n/uiLanguage';
 
 const LANGUAGE_LABELS: Record<Language, { name: string; flag: string }> = {
   fr: { name: 'Français', flag: '🇫🇷' },
   en: { name: 'English', flag: '🇬🇧' },
   es: { name: 'Español', flag: '🇪🇸' },
   sw: { name: 'Kiswahili', flag: '🇹🇿' },
 };
 
 interface LanguageSelectorProps {
   onLanguageChange?: (language: Language) => void;
   compact?: boolean;
 }
 
 export default function LanguageSelector({
   onLanguageChange,
   compact = false,
 }: LanguageSelectorProps) {
   const [language, setLanguage] = useState<Language>('fr');
 
   useEffect(() => {
     const loadLanguage = async () => {
       const stored = await getMetadata('invoice-language');
       if (stored) setLanguage(stored);
     };
     loadLanguage();
   }, []);
 
   const handleChange = async (lang: Language) => {
     setLanguage(lang);
     setUiLanguage(lang);
    await setMetadata('invoice-language', lang);
     onLanguageChange?.(lang);
   };
 
   return (
     <DropdownMenu>
       <DropdownMenuTrigger asChild>
         <Button variant="outline" size={compact ? 'sm' : 'default'} className="gap-2">
           <Globe2 className="w-4 h-4" />
           {compact ? LANGUAGE_LABELS[language].flag : LANGUAGE_LABELS[language].name}
         </Button>
       </DropdownMenuTrigger>
       <DropdownMenuContent align="end">
         {(Object.keys(LANGUAGE_LABELS) as Language[]).map((lang) => (
           <DropdownMenuItem
             key={lang}
             onClick={() => handleChange(lang)}
             className={language === lang ? 'bg-primary/10' : ''}
           >
             <span className="mr-2">{LANGUAGE_LABELS[lang].flag}</span>
             {LANGUAGE_LABELS[lang].name}
           </DropdownMenuItem>
         ))}
       </DropdownMenuContent>
     </DropdownMenu>
   );
 }
 
 export function useInvoiceTranslations() {
   const [language, setLanguage] = useState<Language>('fr');
 
   useEffect(() => {
     const loadLanguage = async () => {
       const stored = await getMetadata('invoice-language');
       if (stored) setLanguage(stored);
     };
     loadLanguage();
   }, []);
 
   return {
     language,
     t: INVOICE_TRANSLATIONS[language],
     setLanguage,
   };
 }