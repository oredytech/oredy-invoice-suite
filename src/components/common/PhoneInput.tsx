import * as React from 'react';
import { Contact } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

type ContactsApi = { select: (props: string[], opts?: { multiple?: boolean }) => Promise<Array<{ tel?: string[]; name?: string[] }>> };

export const contactPickerSupported = () =>
  typeof navigator !== 'undefined' && 'contacts' in navigator && 'ContactsManager' in window;

type Props = Omit<React.ComponentProps<typeof Input>, 'onChange' | 'value'> & {
  value: string;
  onValueChange: (value: string) => void;
  onContactName?: (name: string) => void;
};

/** Phone field: manual typing unchanged, plus a button to pick from the phone's contacts. */
export function PhoneInput({ value, onValueChange, onContactName, className, ...rest }: Props) {
  const pick = async () => {
    if (!contactPickerSupported()) {
      toast.info("Ce navigateur ne permet pas d'ouvrir les contacts. Saisissez le numéro manuellement (disponible sur Chrome Android).");
      return;
    }
    try {
      const api = (navigator as unknown as { contacts: ContactsApi }).contacts;
      const [c] = await api.select(['tel', 'name'], { multiple: false });
      const tel = c?.tel?.find(Boolean);
      if (!tel) { if (c) toast.info("Ce contact n'a pas de numéro."); return; }
      onValueChange(tel.replace(/[\s()-]/g, ''));
      const name = c?.name?.find(Boolean);
      if (name && onContactName) onContactName(name);
    } catch { /* user cancelled */ }
  };
  return (
    <div className="flex gap-2">
      <Input type="tel" inputMode="tel" value={value} onChange={(e) => onValueChange(e.target.value)} className={cn('flex-1', className)} {...rest} />
      <Button type="button" variant="outline" size="icon" onClick={pick} aria-label="Choisir dans les contacts" title="Choisir dans les contacts">
        <Contact className="h-4 w-4" />
      </Button>
    </div>
  );
}
