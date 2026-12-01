import * as React from "react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    const fileRef = React.useRef<HTMLInputElement | null>(null);
    const [names, setNames] = React.useState('');
    if (type === 'file' && !className?.includes('hidden')) {
      return <div className={cn('w-full space-y-1', className)}>
        <input {...props} type="file" className="sr-only" ref={node => {
          fileRef.current = node;
          if (typeof ref === 'function') ref(node);
          else if (ref) ref.current = node;
        }} onChange={event => {
          setNames(Array.from(event.target.files || []).map(file => file.name).join(', '));
          props.onChange?.(event);
        }} />
        <Button type="button" variant="outline" disabled={props.disabled} onClick={() => fileRef.current?.click()} className="h-auto min-h-10 w-full whitespace-normal text-left">
          <Upload className="shrink-0" /> Cliquez pour ajouter {props.multiple ? 'des fichiers' : 'un fichier'}
        </Button>
        {names && <p className="break-all text-xs text-muted-foreground">{names}</p>}
      </div>;
    }
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
