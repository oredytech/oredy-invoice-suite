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
      <p className="text-sm text-muted-foreground">Activez les parties dont vous avez besoin, puis choisissez les outils à garder dans chacune. Le menu et le tableau de bord n'afficheront que ces éléments.</p>
      <UsageModesPicker value={value} onChange={setValue} />
      <Button className="rounded-xl" onClick={async () => { if (!value.some((v) => !String(v).startsWith('feat:'))) return toast.error('Choisissez au moins une option'); await save(value); toast.success('Menu mis à jour'); }}>Enregistrer</Button>
    </div>
  );
}
