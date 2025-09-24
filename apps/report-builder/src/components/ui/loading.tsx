import { Loader2 } from 'lucide-react';
import { Card } from './card';

interface LoadingProps {
  message?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'card' | 'inline';
}

export function Loading({ 
  message = 'Veriler yükleniyor...', 
  size = 'md',
  variant = 'card' 
}: LoadingProps) {
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-8 w-8',
    lg: 'h-12 w-12'
  };

  const LoadingContent = () => (
    <div className="flex flex-col items-center justify-center p-8">
      <Loader2 className={`${sizeClasses[size]} animate-spin text-primary mb-4`} />
      <p className="text-muted-foreground text-center">{message}</p>
    </div>
  );

  if (variant === 'inline') {
    return <LoadingContent />;
  }

  return (
    <Card>
      <LoadingContent />
    </Card>
  );
}

export function TableLoading() {
  return (
    <div className="p-8 text-center">
      <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
      <p className="text-muted-foreground">Tablo verileri yükleniyor...</p>
    </div>
  );
}

export function PageLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="h-12 w-12 animate-spin mx-auto mb-4 text-primary" />
        <h2 className="text-xl font-semibold text-foreground mb-2">Sayfa Yükleniyor</h2>
        <p className="text-muted-foreground">Lütfen bekleyiniz...</p>
      </div>
    </div>
  );
}