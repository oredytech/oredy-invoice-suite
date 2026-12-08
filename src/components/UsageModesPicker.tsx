import { EmojiIcon } from '@/components/common/EmojiIcon';
import { Check } from 'lucide-react';
import { USAGE_MODES, MODE_FEATURES, featureKey, type UsageMode } from '@/config/usageModes';

/** Value holds mode keys plus optional `feat:<key>` tool selections. */
export function UsageModesPicker({ value, onChange }: { value: UsageMode[]; onChange: (v: UsageMode[]) => void }) {
  const list = value as string[];
  const set = (v: string[]) => onChange(v as UsageMode[]);
  const toggleMode = (k: UsageMode) => {
    if (list.includes(k)) {
      const own = (MODE_FEATURES[k] || []).map((f) => featureKey(f.key));
      set(list.filter((x) => x !== k && !own.includes(x)));
    } else set([...list, k]);
  };
  const toggleFeat = (m: UsageMode, fk: string) => {
    const own = (MODE_FEATURES[m] || []).map((f) => featureKey(f.key));
    const explicit = own.filter((x) => list.includes(x));
    // No explicit choice yet = all on; unticking one keeps the others.
    const current = explicit.length ? explicit : own;
    const next = current.includes(fk) ? current.filter((x) => x !== fk) : [...current, fk];
    if (!next.length) return;
    set([...list.filter((x) => !own.includes(x)), ...(next.length === own.length ? [] : next)]);
  };
  return (
    <div className="grid gap-2">
      {USAGE_MODES.map((m) => {
        const on = list.includes(m.key);
        const feats = MODE_FEATURES[m.key] || [];
        const own = feats.map((f) => featureKey(f.key));
        const explicit = own.filter((x) => list.includes(x));
        return (
          <div key={m.key} className={`rounded-xl border transition-all ${on ? 'border-primary bg-primary/10 ring-2 ring-primary/30' : 'border-border hover:border-primary/50 hover:bg-muted/50'}`}>
            <button type="button" onClick={() => toggleMode(m.key)} aria-pressed={on} className="w-full flex items-center gap-3 p-3 text-left">
              <EmojiIcon e={m.icon} className="h-6 w-6 text-primary" />
              <span className="flex-1 min-w-0">
                <span className="block font-medium text-sm text-foreground">{m.label}</span>
                <span className="block text-xs text-muted-foreground">{m.desc}</span>
              </span>
              <span className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${on ? 'bg-primary border-primary text-primary-foreground' : ''}`}>{on && <Check className="w-3 h-3" />}</span>
            </button>
            {on && feats.length > 0 && (
              <div className="px-3 pb-3">
                <p className="text-[11px] text-muted-foreground mb-1.5">Outils à afficher :</p>
                <div className="flex flex-wrap gap-1.5">
                  {feats.map((f) => {
                    const fk = featureKey(f.key);
                    const active = explicit.length ? explicit.includes(fk) : true;
                    return (
                      <button key={f.key} type="button" onClick={() => toggleFeat(m.key, fk)} aria-pressed={active}
                        className={`text-xs px-2.5 py-1 rounded-full border flex items-center gap-1 ${active ? 'bg-primary text-primary-foreground border-primary' : 'bg-background text-muted-foreground border-border'}`}>
                        {active && <Check className="w-3 h-3" />}{f.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
