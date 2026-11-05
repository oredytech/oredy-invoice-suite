import { useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { UsageModesPicker } from '@/components/UsageModesPicker';
import { useUsageModes } from '@/hooks/useUsageModes';
import { USAGE_MODES, type UsageMode } from '@/config/usageModes';

export default function MyFeatures() {
  const { modes, save } = useUsageModes();
  const [value, setValue] = useState<UsageMode[]>([]);
  useEffect(() => { setValue(modes?.length ? modes : USAGE_MODES.map((m) => m.key)); }, [modes]);
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-bold flex items-center gap-2"><SlidersHorizontal className="w-6 h-6 text-primary" />Mes fonctionnalités</h1>
      <p className="text-sm text-muted-foreground">Choisissez ce que vous utilisez. Le menu n'affichera que ces parties.</p>
      <UsageModesPicker value={value} onChange={setValue} />
      <Button className="rounded-xl" onClick={async () => { if (!value.length) return toast.error('Choisissez au moins une option'); await save(value); toast.success('Menu mis à jour'); }}>Enregistrer</Button>
    </div>
  );
}
