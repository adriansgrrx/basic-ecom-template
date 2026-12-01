import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface CategoryComboboxProps {
  value: string;
  onChange: (value: string) => void;
  categories: string[];
  placeholder?: string;
  required?: boolean;
}

export function CategoryCombobox({
  value,
  onChange,
  categories,
  placeholder = 'Select or type a category...',
  required = false,
}: CategoryComboboxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = useState(false);

  const normalizedCategories = useMemo(() => {
    const map = new Map<string, string>();
    for (const raw of categories) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!map.has(key)) {
        map.set(key, trimmed);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [categories]);

  const trimmedValue = value.trim();
  const normalizedQuery = trimmedValue.toLowerCase();

  const filteredCategories = useMemo(() => {
    if (!normalizedQuery) return normalizedCategories;
    return normalizedCategories.filter((cat) =>
      cat.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedCategories, normalizedQuery]);

  const exactMatch = useMemo(
    () => normalizedCategories.find((cat) => cat.toLowerCase() === normalizedQuery),
    [normalizedCategories, normalizedQuery]
  );

  const isNewCategory = trimmedValue.length > 0 && !exactMatch;

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  const selectCategory = (next: string) => {
    onChange(next.trim());
    setOpen(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (e.key === 'ArrowDown' && !open) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (e.key === 'Enter' && open) {
      e.preventDefault();
      if (exactMatch) {
        selectCategory(exactMatch);
      } else if (trimmedValue) {
        selectCategory(trimmedValue);
      } else if (filteredCategories.length > 0) {
        selectCategory(filteredCategories[0]);
      }
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <Input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          required={required}
          value={value}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className={cn(
            'min-h-[44px] rounded-sm text-xs',
            isNewCategory ? 'pr-20' : 'pr-9'
          )}
        />

        {isNewCategory && (
          <Badge
            variant="secondary"
            className="pointer-events-none absolute right-9 rounded-sm px-1.5 py-0 text-xs font-medium"
          >
            New
          </Badge>
        )}

        <button
          type="button"
          tabIndex={-1}
          aria-label="Toggle category list"
          onClick={() => {
            setOpen((prev) => {
              const next = !prev;
              if (next) inputRef.current?.focus();
              return next;
            });
          }}
          className="absolute right-0 top-0 flex h-full w-9 items-center justify-center text-muted-foreground hover:text-foreground"
        >
          <ChevronsUpDown className="h-3.5 w-3.5" />
        </button>
      </div>

      {open && (
        <div
          role="listbox"
          className="absolute z-50 mt-1 w-full rounded-sm border border-border bg-popover text-popover-foreground shadow-md"
        >
          <div className="max-h-48 overflow-y-auto p-1">
            {filteredCategories.length > 0 ? (
              filteredCategories.map((category) => {
                const isSelected = category.toLowerCase() === normalizedQuery;
                return (
                  <button
                    key={category}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selectCategory(category)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-sm px-2.5 py-2 text-left text-xs transition-colors hover:bg-accent hover:text-accent-foreground',
                      isSelected && 'bg-accent/60 font-medium'
                    )}
                  >
                    <span className="truncate">{category}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })
            ) : !isNewCategory ? (
              <p className="px-2.5 py-2 text-xs text-muted-foreground">
                Type a name to create a category.
              </p>
            ) : null}

            {isNewCategory && (
              <button
                type="button"
                role="option"
                aria-selected={false}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selectCategory(trimmedValue)}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-sm px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
                  filteredCategories.length > 0 && 'mt-1 border-t border-border pt-2'
                )}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <Plus className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Create &ldquo;{trimmedValue}&rdquo;</span>
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
