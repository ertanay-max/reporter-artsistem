import { AlertCircle, RefreshCw } from 'lucide-react';
import { Card } from './card';
import { Button } from './button';

interface ErrorDisplayProps {
  title?: string;
  message?: string | React.ReactNode;
  onRetry?: () => void;
  showRetry?: boolean;
  variant?: 'card' | 'inline';
}

export function ErrorDisplay({ 
  title = 'Hata Oluştu',
  message = 'Bir sorun yaşandı. Lütfen daha sonra tekrar deneyin.',
  onRetry,
  showRetry = true,
  variant = 'card'
}: ErrorDisplayProps) {
  const ErrorContent = () => (
    <div className="text-center p-8">
      <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
      <h2 className="text-xl font-semibold text-foreground mb-2">{title}</h2>
      <div className="text-muted-foreground mb-4">{message}</div>
      {showRetry && (
        <Button 
          onClick={onRetry || (() => window.location.reload())}
          className="flex items-center gap-2"
        >
          <RefreshCw className="h-4 w-4" />
          Tekrar Dene
        </Button>
      )}
    </div>
  );

  if (variant === 'inline') {
    return <ErrorContent />;
  }

  return (
    <Card>
      <ErrorContent />
    </Card>
  );
}

export function APIError({ 
  apiUrl,
  onRetry
}: { 
  apiUrl?: string;
  onRetry?: () => void;
}) {
  return (
    <ErrorDisplay
      title="API Bağlantı Hatası"
      message={
        <>
          Backend API'ye bağlanırken bir sorun yaşandı. Lütfen backend servisinin çalıştığından emin olun.
          {apiUrl && (
            <div className="mt-2 text-sm text-muted-foreground">
              API URL: {apiUrl}
            </div>
          )}
        </>
      }
      onRetry={onRetry}
    />
  );
}

export function DataError() {
  return (
    <ErrorDisplay
      title="Veri Yükleme Hatası"
      message="Veriler yüklenirken bir hata oluştu. Bağlantınızı kontrol edin ve tekrar deneyin."
    />
  );
}

export function NotFoundError({ 
  resource = 'sayfa' 
}: { 
  resource?: string 
}) {
  return (
    <ErrorDisplay
      title="Bulunamadı"
      message={`Aradığınız ${resource} bulunamadı.`}
      showRetry={false}
    />
  );
}