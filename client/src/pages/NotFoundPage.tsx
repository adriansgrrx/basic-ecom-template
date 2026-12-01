import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-24 sm:py-32 text-center space-y-6">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted-foreground">
        404
      </p>
      <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-foreground">
        Page not found
      </h1>
      <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
        This page does not exist or has been moved.
      </p>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <Button
          asChild
          className="w-full sm:w-auto min-h-[44px] px-7 rounded-sm text-xs font-semibold uppercase tracking-wider"
        >
          <Link to="/">Back to Home</Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="w-full sm:w-auto min-h-[44px] px-7 rounded-sm text-xs font-semibold uppercase tracking-wider"
        >
          <Link to="/products">All Products</Link>
        </Button>
      </div>
    </div>
  );
}
