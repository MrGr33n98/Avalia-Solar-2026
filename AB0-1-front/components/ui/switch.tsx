'use client';

import * as React from 'react';
import * as SwitchPrimitives from '@radix-ui/react-switch';

import { cn } from '@/lib/utils';

type SwitchProps = React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root> & { compact?: boolean };

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  SwitchProps
>(({ className, compact = false, ...props }, ref) => (
  <SwitchPrimitives.Root
    className={cn(
      'peer shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50',
      compact
        ? 'group inline-grid h-12 w-12 min-h-12 min-w-12 place-items-center rounded-lg bg-transparent'
        : 'inline-flex h-6 w-11 items-center rounded-full border-2 border-transparent transition-colors data-[state=checked]:bg-primary data-[state=unchecked]:bg-input',
      className
    )}
    {...props}
    ref={ref}
  >
    {compact ? (
      <span aria-hidden="true" data-testid="compact-switch-track"
        className="pointer-events-none inline-flex h-6 w-11 items-center rounded-full border-2 border-transparent bg-input transition-colors group-data-[state=checked]:bg-primary motion-reduce:transition-none">
        <SwitchPrimitives.Thumb className="block h-5 w-5 shrink-0 rounded-full bg-background shadow-sm transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0 motion-reduce:transition-none" />
      </span>
    ) : (
      <SwitchPrimitives.Thumb
        className="pointer-events-none block h-5 w-5 rounded-full bg-background shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0"
      />
    )}
  </SwitchPrimitives.Root>
));
Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };
