import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Plus, Trash2 } from 'lucide-react';
import { useId, useRef, useState, type DragEvent } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { uploadMultipleImages, type UploadFolder } from '@/lib/upload';
import { cn } from '@/lib/utils';

interface ProductImagesFieldProps {
  label?: string;
  images: string[];
  onChange: (nextImages: string[]) => void;
  folder?: UploadFolder;
  maxImages?: number;
  gridClassName?: string;
}

export function ProductImagesField({
  label = 'Product Photos',
  images,
  onChange,
  folder = 'products',
  maxImages = 8,
  gridClassName = 'grid-cols-2 sm:grid-cols-4 gap-2.5',
}: ProductImagesFieldProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [pendingUrl, setPendingUrl] = useState('');

  const remainingSlots = Math.max(0, maxImages - images.length);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    if (remainingSlots <= 0) {
      toast.error(`Maximum of ${maxImages} images allowed`);
      return;
    }

    const selected = Array.from(fileList).slice(0, remainingSlots);
    if (fileList.length > remainingSlots) {
      toast.info(`Uploading first ${remainingSlots} of ${maxImages} max photos.`);
    }

    setUploading(true);
    try {
      const result = await uploadMultipleImages(selected, folder);
      onChange([...images, ...result.urls]);
      toast.success(
        `${result.urls.length} ${result.urls.length === 1 ? 'photo' : 'photos'} uploaded`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to upload photos');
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
    void handleFiles(e.dataTransfer.files);
  };

  const moveImage = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= images.length || fromIndex === toIndex) return;
    const next = [...images];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    onChange(next);
  };

  const removeImage = (index: number) => {
    onChange(images.filter((_, i) => i !== index));
  };

  const addPendingUrl = () => {
    const trimmed = pendingUrl.trim();
    if (!trimmed) return;
    if (remainingSlots <= 0) {
      toast.error(`Maximum of ${maxImages} images allowed`);
      return;
    }
    onChange([...images, trimmed]);
    setPendingUrl('');
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={inputId} className="text-xs">
          {label} ({images.length}/{maxImages})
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
        multiple
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="hidden"
        onChange={(e) => {
          void handleFiles(e.target.files);
        }}
      />

      {images.length > 0 && (
        <div className={cn('grid', gridClassName)}>
          {images.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="group relative border border-border rounded-sm overflow-hidden bg-muted/30"
            >
              <div className="aspect-[4/5] w-full bg-muted overflow-hidden">
                <img
                  src={url}
                  alt={`Product photo ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
              </div>

              {idx === 0 && (
                <Badge className="absolute top-1.5 left-1.5 rounded-sm text-xs px-1.5 py-0.5">
                  Primary
                </Badge>
              )}

              <div className="flex items-center justify-between gap-1 p-1 bg-background border-t border-border">
                <div className="flex items-center gap-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-sm"
                    disabled={idx === 0}
                    onClick={() => moveImage(idx, idx - 1)}
                    aria-label="Move photo left"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-sm"
                    disabled={idx === images.length - 1}
                    onClick={() => moveImage(idx, idx + 1)}
                    aria-label="Move photo right"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 rounded-sm text-muted-foreground hover:text-destructive"
                  onClick={() => removeImage(idx)}
                  aria-label="Remove photo"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {remainingSlots > 0 && (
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
            'flex flex-col items-center justify-center gap-1 rounded-sm border border-dashed p-4 text-center cursor-pointer transition-colors min-h-[92px]',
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
            {uploading ? 'Uploading...' : 'Click or drag photos to upload'}
          </span>
          <span className="text-xs text-muted-foreground">
            Up to {remainingSlots} more · Max 5 MB each
          </span>
        </div>
      )}

      {showUrlInput && (
        <div className="flex items-center gap-2">
          <Input
            value={pendingUrl}
            onChange={(e) => setPendingUrl(e.target.value)}
            placeholder="https://example.com/image.jpg"
            className="min-h-[40px] rounded-sm text-xs"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addPendingUrl();
              }
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addPendingUrl}
            className="min-h-[40px] rounded-sm text-xs shrink-0"
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Add
          </Button>
        </div>
      )}
    </div>
  );
}
