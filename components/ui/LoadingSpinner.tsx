import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  message?: string;
  fullScreen?: boolean;
  className?: string;
}

const sizes = { sm: 16, md: 32, lg: 40, xl: 48 };

export default function LoadingSpinner({
  size = 'md', message, fullScreen = false, className = '',
}: LoadingSpinnerProps) {
  return (
    <div
      role="status"
      aria-label={message ?? 'Loading'}
      className={`flex flex-col items-center justify-center gap-3 ${fullScreen ? 'fixed inset-0 z-50 bg-white/90' : ''} ${className}`}
    >
      <Loader2 aria-hidden="true" size={sizes[size]} className="text-blue-600 motion-safe:animate-spin" strokeWidth={2.5} />
      {message && <p className="text-sm font-medium text-slate-600">{message}</p>}
    </div>
  );
}

export function PageLoading() {
  return <LoadingSpinner message="Loading…" className="min-h-[60svh] w-full px-4 py-12" />;
}

export function SectionLoading({ message = 'Loading…' }: { message?: string }) {
  return <LoadingSpinner message={message} className="min-h-32 w-full px-4 py-6" />;
}

export function InlineLoading({ message }: { message?: string }) {
  return (
    <span role="status" aria-label={message ?? 'Loading'} className="inline-flex items-center gap-2">
      <Loader2 aria-hidden="true" size={16} className="motion-safe:animate-spin" />
      {message && <span>{message}</span>}
    </span>
  );
}
