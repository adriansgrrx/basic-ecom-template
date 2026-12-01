import { ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import { useId, useRef, useState, type DragEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getMaxFileSizeMb, uploadSingleImage, type UploadFolder } from '@/lib/upload';
import { cn } from '@/lib/utils';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  folder?: UploadFolder;
  aspectClassName?: string;
  helperText?: string;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  folder = 'cms',
  aspectClassName = 'aspect-[16/9]',
  helperText,
}: ImageUploadFieldProps) {
  const resolvedHelperText =
    helperText ?? `JPG, PNG, WebP or AVIF up to ${getMaxFileSizeMb(folder)} MB`;
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const result = await uploadSingleImage(file, folder);
      onChange(result.url);
      toast.success('Image uploaded');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to upload image');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (uploading) return;
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={inputId} className="text-xs">
          {label}
        </Label>
        <button
          type="button"
          onClick={() => setShowUrlInput((prev) => !prev)}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {showUrlInput ? 'Hide URL' : 'Use URL'}
        </button>
      </div>

      <input
        id={inputId}
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
        }}
      />

      {value ? (
        <div className="border border-border rounded-sm overflow-hidden bg-muted/30">
          <div className={cn('relative w-full overflow-hidden bg-muted', aspectClassName)}>
            <img
              src={value}
              alt={label}
              className="h-full w-full object-cover"
            />
            {uploading && (
              <div className="absolute inset-0 bg-background/75 flex items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 p-2 bg-background border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[36px] rounded-sm text-xs flex-1"
            >
              <Upload className="h-3.5 w-3.5 mr-1.5" />
              {uploading ? 'Uploading...' : 'Replace Photo'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={uploading}
              onClick={() => onChange('')}
              className="min-h-[36px] rounded-sm text-xs text-muted-foreground hover:text-destructive"
              aria-label={`Remove ${label}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => {
            if (!uploading) fileInputRef.current?.click();
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={cn(
            'flex flex-col items-center justify-center gap-1.5 rounded-sm border border-dashed p-5 text-center cursor-pointer transition-colors min-h-[116px]',
            dragging
              ? 'border-primary bg-primary/5'
              : 'border-border hover:border-foreground/50 hover:bg-muted/30'
          )}
        >
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          ) : (
            <ImagePlus className="h-5 w-5 text-muted-foreground" />
          )}
          <span className="text-xs font-medium">
            {uploading ? 'Uploading...' : 'Click or drag to upload'}
          </span>
          <span className="text-xs text-muted-foreground">{resolvedHelperText}</span>
        </div>
      )}

      {showUrlInput && (
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://example.com/image.jpg"
          className="min-h-[40px] rounded-sm text-xs"
        />
      )}
    </div>
  );
}
