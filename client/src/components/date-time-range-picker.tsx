import { addDays, format, isValid, startOfDay } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface PickupDateTimePickerProps {
  id?: string;
  date?: Date;
  onDateChange: (date: Date | undefined) => void;
  error?: string;
  maxDaysAhead?: number;
  className?: string;
}

export function formatPickupDateTime(date: Date | undefined): string {
  if (!date || !isValid(date)) return '';
  return format(date, 'EEE, MMM d, yyyy');
}

export function PickupDateTimePicker({
  id = 'pickupDate',
  date,
  onDateChange,
  error,
  maxDaysAhead = 30,
  className,
}: PickupDateTimePickerProps) {
  const [open, setOpen] = React.useState(false);

  const today = React.useMemo(() => startOfDay(new Date()), []);
  const maxDate = React.useMemo(() => startOfDay(addDays(today, maxDaysAhead)), [today, maxDaysAhead]);

  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={id} className="text-xs">
        Preferred Pickup Date *
      </Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
            className={cn(
              'w-full min-h-[44px] justify-start text-left text-xs font-normal rounded-sm',
              !date && 'text-muted-foreground',
              error && 'border-destructive focus-visible:ring-destructive'
            )}
          >
            <CalendarIcon className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">
              {date && isValid(date) ? format(date, 'EEE, MMM d, yyyy') : 'Select pickup date'}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start" sideOffset={4}>
          <Calendar
            mode="single"
            selected={date}
            onSelect={(nextDate) => {
              onDateChange(nextDate ? startOfDay(nextDate) : undefined);
              if (nextDate) setOpen(false);
            }}
            disabled={{ before: today, after: maxDate }}
            startMonth={today}
            endMonth={maxDate}
            autoFocus
          />
        </PopoverContent>
      </Popover>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
