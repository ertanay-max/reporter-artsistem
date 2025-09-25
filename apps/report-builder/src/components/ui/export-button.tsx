'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';

interface ExportButtonProps {
  onExport: () => Promise<void>;
  disabled?: boolean;
  className?: string;
  children?: React.ReactNode;
}

export function ExportButton({ 
  onExport, 
  disabled = false, 
  className = "", 
  children = "Excel'e Aktar" 
}: ExportButtonProps) {
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    if (disabled || isExporting) return;
    
    setIsExporting(true);
    try {
      await onExport();
    } catch (error) {
      console.error('Export failed:', error);
      // You could add a toast notification here
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Button
      onClick={handleExport}
      disabled={disabled || isExporting}
      size="sm"
      variant="outline"
      className={`h-8 text-xs ${className}`}
    >
      <Download className="h-3 w-3 mr-1" />
      {isExporting ? 'Aktarılıyor...' : children}
    </Button>
  );
}

export default ExportButton;