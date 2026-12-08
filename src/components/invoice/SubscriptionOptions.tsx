import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useEffect, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RecurrenceFrequency } from '@/types/invoice';
import { CalendarClock, RefreshCw, Plus } from 'lucide-react';
import { calculateDueDate } from '@/hooks/useSubscriptions';
import { useSubscriptionServices } from '@/hooks/useSubscriptionServices';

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
  startDate?: string;
  onStartDateChange?: (value: string) => void;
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
  startDate,
  onStartDateChange,
}: SubscriptionOptionsProps) {
  const { services } = useSubscriptionServices();
  const [mode, setMode] = useState<'select' | 'create'>('select');
  const [newServiceName, setNewServiceName] = useState('');

  const effectiveStartDate = startDate || documentDate || new Date().toISOString().split('T')[0];

  // Auto-calculate end date from start date + frequency
  useEffect(() => {
    if (isSubscription && effectiveStartDate) {
      const calculated = calculateDueDate(effectiveStartDate, frequency);
      onRenewalDateChange(calculated);
    }
  }, [frequency, effectiveStartDate, isSubscription]);

  const handleServiceSelect = (serviceId: string) => {
    if (serviceId === '__create__') {
      setMode('create');
      return;
    }
    const service = services.find(s => s.id === serviceId);
    if (service) {
      onServiceNameChange(service.name);
      if (service.defaultFrequency) {
        onFrequencyChange(service.defaultFrequency as RecurrenceFrequency);
      }
    }
  };

  const handleCreateService = () => {
    if (newServiceName.trim()) {
      onServiceNameChange(newServiceName.trim());
      setMode('select');
      setNewServiceName('');
    }
  };

  return (
    <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <RefreshCw className="w-4 h-4 text-primary" />
          <Label className="font-medium">Abonnement récurrent</Label>
        </div>
        <Switch checked={isSubscription} onCheckedChange={onSubscriptionChange} />
      </div>

      {isSubscription && (
        <div className="space-y-4 pt-2 animate-fade-in">
          {/* Service Selection */}
          <div className="space-y-2">
            <Label>Service d'abonnement</Label>
            {mode === 'select' ? (
              <div className="space-y-2">
                <Select
                  value={services.find(s => s.name === serviceName)?.id || ''}
                  onValueChange={handleServiceSelect}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un service..." />
                  </SelectTrigger>
                  <SelectContent>
                    {services.filter(s => s.isActive).map(service => (
                      <SelectItem key={service.id} value={service.id}>
                        {service.name} {service.defaultPrice ? `- ${service.defaultPrice} ${service.defaultCurrency}` : ''}
                      </SelectItem>
                    ))}
                    <SelectItem value="__create__">
                      <span className="flex items-center gap-1">
                        <Plus className="w-3 h-3" /> Créer un nouveau service
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
                {serviceName && !services.find(s => s.name === serviceName) && (
                  <Input
                    value={serviceName}
                    onChange={(e) => onServiceNameChange(e.target.value)}
                    placeholder="Nom du service"
                  />
                )}
              </div>
            ) : (
              <div className="flex gap-2">
                <Input
                  value={newServiceName}
                  onChange={(e) => setNewServiceName(e.target.value)}
                  placeholder="Nom du nouveau service..."
                  onKeyDown={(e) => e.key === 'Enter' && handleCreateService()}
                />
                <Button size="sm" onClick={handleCreateService}>OK</Button>
                <Button size="sm" variant="ghost" onClick={() => setMode('select')}>Annuler</Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Fréquence</Label>
              <Select value={frequency} onValueChange={(v) => onFrequencyChange(v as RecurrenceFrequency)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(frequencyLabels).map(([key, label]) => (
                    <SelectItem key={key} value={key}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Date de début</Label>
              <Input
                type="date"
                value={effectiveStartDate}
                onChange={(e) => onStartDateChange?.(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="flex items-center gap-1">
              <CalendarClock className="w-3 h-3" />
              Date de fin d'échéance
            </Label>
            <Input
              type="date"
              value={renewalDate}
              onChange={(e) => onRenewalDateChange(e.target.value)}
            />
          </div>

          <p className="text-xs text-muted-foreground bg-primary/10 p-2 rounded">
            <EmojiIcon e="📅" /> Proposée automatiquement (début + fréquence), modifiable si l'échéance réelle diffère.
            Toute période entamée est comptée entièrement.
          </p>
        </div>
      )}
    </div>
  );
}
