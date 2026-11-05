import { Check } from 'lucide-react';
import { USAGE_MODES, type UsageMode } from '@/config/usageModes';

export function UsageModesPicker({ value, onChange }: { value: UsageMode[]; onChange: (v: UsageMode[]) => void }) {
  const toggle = (k: UsageMode) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  return (
    <div className="grid gap-2">
      {USAGE_MODES.map((m) => {
        const on = value.includes(m.key);
        return (
          <button key={m.key} type="button" onClick={() => toggle(m.key)}
            className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${on ? 'border-primary bg-primary/10 ring-2 ring-primary/30' : 'border-border hover:border-primary/50 hover:bg-muted/50'}`}>
            <span className="text-2xl">{m.icon}</span>
            <span className="flex-1 min-w-0">
              <span className="block font-medium text-sm text-foreground">{m.label}</span>
              <span className="block text-xs text-muted-foreground">{m.desc}</span>
            </span>
            <span className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${on ? 'bg-primary border-primary text-primary-foreground' : ''}`}>{on && <Check className="w-3 h-3" />}</span>
          </button>
        );
      })}
    </div>
  );
}
