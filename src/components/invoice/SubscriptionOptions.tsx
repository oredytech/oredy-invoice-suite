import { useEffect } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RecurrenceFrequency } from '@/types/invoice';
import { CalendarClock, RefreshCw } from 'lucide-react';
import { calculateDueDate } from '@/hooks/useSubscriptions';

interface SubscriptionOptionsProps {
  isSubscription: boolean;
  onSubscriptionChange: (value: boolean) => void;
  frequency: RecurrenceFrequency;
  onFrequencyChange: (value: RecurrenceFrequency) => void;
  serviceName: string;
  onServiceNameChange: (value: string) => void;
  renewalDate: string;
  onRenewalDateChange: (value: string) => void;
  documentDate?: string;
}

const frequencyLabels: Record<RecurrenceFrequency, string> = {
  weekly: 'Hebdomadaire',
  monthly: 'Mensuel',
  quarterly: 'Trimestriel',
  yearly: 'Annuel',
};

export function SubscriptionOptions({
  isSubscription,
  onSubscriptionChange,
  frequency,
  onFrequencyChange,
  serviceName,
  onServiceNameChange,
  renewalDate,
  onRenewalDateChange,
  documentDate,
}: SubscriptionOptionsProps) {
  // Auto-calculate renewal date when frequency or document date changes
  useEffect(() => {
    if (isSubscription && documentDate) {
      const calculated = calculateDueDate(documentDate, frequency);
      onRenewalDateChange(calculated);
    }
  }, [frequency, documentDate, isSubscription]);

  return (
    <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <RefreshCw className="w-4 h-4 text-primary" />
          <Label className="font-medium">Abonnement récurrent</Label>
        </div>
        <Switch
          checked={isSubscription}
          onCheckedChange={onSubscriptionChange}
        />
      </div>

      {isSubscription && (
        <div className="space-y-4 pt-2 animate-fade-in">
          <div className="space-y-2">
            <Label>Nom du service</Label>
            <Input
              value={serviceName}
              onChange={(e) => onServiceNameChange(e.target.value)}
              placeholder="Ex: Hébergement web, Maintenance..."
              className="input-oredy"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Fréquence de renouvellement</Label>
              <Select value={frequency} onValueChange={(v) => onFrequencyChange(v as RecurrenceFrequency)}>
                <SelectTrigger className="input-oredy">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(frequencyLabels).map(([key, label]) => (
                    <SelectItem key={key} value={key}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                <CalendarClock className="w-3 h-3" />
                Date d'échéance (auto)
              </Label>
              <Input
                type="date"
                value={renewalDate}
                readOnly
                className="input-oredy bg-muted cursor-not-allowed"
              />
            </div>
          </div>

          <p className="text-xs text-muted-foreground bg-primary/10 p-2 rounded">
            📅 La date d'échéance est calculée automatiquement à partir de la date du document et de la fréquence choisie.
            Un email sera envoyé au client avant l'échéance avec un lien de paiement.
          </p>
        </div>
      )}
    </div>
  );
}
