import { useState, useEffect } from 'react';
import { Check, ChevronsUpDown, UserPlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { ClientWithStats } from '@/types/client';

interface ClientSelectorProps {
  clients: ClientWithStats[];
  selectedClientId?: string;
  onSelect: (client: ClientWithStats | null) => void;
  onCreateNew?: () => void;
  disabled?: boolean;
}

export function ClientSelector({
  clients,
  selectedClientId,
  onSelect,
  onCreateNew,
  disabled = false,
}: ClientSelectorProps) {
  const [open, setOpen] = useState(false);

  const selectedClient = clients.find((c) => c.id === selectedClientId);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between input-oredy"
          disabled={disabled}
        >
          {selectedClient ? (
            <span className="truncate">{selectedClient.name}</span>
          ) : (
            <span className="text-muted-foreground">Sélectionner un client...</span>
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[300px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Rechercher un client..." />
          <CommandList>
            <CommandEmpty>
              <div className="p-2 text-center text-sm text-muted-foreground">
                Aucun client trouvé
              </div>
            </CommandEmpty>
            <CommandGroup heading="Carnet d'adresses">
              {clients.map((client) => (
                <CommandItem
                  key={client.id}
                  value={client.name}
                  onSelect={() => {
                    onSelect(client);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      'mr-2 h-4 w-4',
                      selectedClientId === client.id ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                  <div className="flex-1 truncate">
                    <p className="font-medium">{client.name}</p>
                    {client.email && (
                      <p className="text-xs text-muted-foreground">{client.email}</p>
                    )}
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
            {onCreateNew && (
              <CommandGroup>
                <CommandItem
                  onSelect={() => {
                    onCreateNew();
                    setOpen(false);
                  }}
                  className="text-primary"
                >
                  <UserPlus className="mr-2 h-4 w-4" />
                  Nouveau client
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
