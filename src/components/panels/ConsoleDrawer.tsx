import React from 'react';
import { X, Terminal } from 'lucide-react';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';

interface ConsoleDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  logs: string[];
}

export const ConsoleDrawer: React.FC<ConsoleDrawerProps> = ({
  isOpen,
  onClose,
  logs,
}) => {
  if (!isOpen) return null;

  return (
    <div className="border-t border-border h-45 bg-card p-3 overflow-y-auto flex-none font-mono text-xs tabular-nums select-text animate-fade-in z-20">
      <div className="flex items-center justify-between border-b border-border pb-2 mb-2">
        <div className="flex items-center gap-2">
          <Terminal className="size-3.5 text-brand" />
          <strong className="text-foreground tracking-wider uppercase">
            Execution Console
          </strong>
        </div>
        <Button type="button" variant="ghost" size="xs" onClick={onClose}>
          <span>Collapse</span>
          <X className="size-3" />
        </Button>
      </div>

      <div className="space-y-1 text-xs leading-relaxed text-muted-foreground">
        {logs.map((line, i) => {
          const isError = line.includes('ERR') || line.includes('fail');
          const isSuccess =
            line.includes('MATCH') || line.includes('PASS') || line.includes('complete');
          const isWarn = line.includes('awaiting') || line.includes('DEMO');

          return (
            <div key={`${i}-${line.slice(0, 16)}`} className="flex gap-2 items-start">
              <span className="text-dim select-none">›</span>
              <span
                className={cn(
                  isError && 'text-destructive font-semibold',
                  isSuccess && 'text-status-ok font-semibold',
                  isWarn && 'text-brand',
                )}
              >
                {line}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
