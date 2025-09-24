/**
 * Frontend Currency Formatting Utility for Turkish Business Applications
 * Based on Turkish business standards with proper locale formatting
 */

export interface CurrencyFormatOptions {
  currency: 'TRY' | 'USD' | 'EUR';
  decimalPlaces?: number;
  showSymbol?: boolean;
  compact?: boolean;
}

export interface CurrencyField {
  field: string;
  currency: 'TRY' | 'USD' | 'EUR';
}

export class CurrencyFormatter {
  /**
   * Format a number as currency based on Turkish business standards
   */
  static formatCurrency(amount: number | string | null | undefined, options: CurrencyFormatOptions): string {
    if (amount === null || amount === undefined) {
      return options.showSymbol !== false ? this.getCurrencySymbol(options.currency) + '0,00' : '0,00';
    }

    const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
    
    if (isNaN(numericAmount)) {
      return options.showSymbol !== false ? this.getCurrencySymbol(options.currency) + '0,00' : '0,00';
    }

    const { currency, decimalPlaces = 2, showSymbol = true, compact = false } = options;

    // Format with compact notation for large numbers
    if (compact && Math.abs(numericAmount) >= 1000000) {
      const compactValue = numericAmount / 1000000;
      const formatted = new Intl.NumberFormat('tr-TR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(compactValue);
      const symbol = showSymbol ? this.getCurrencySymbol(currency) : '';
      return `${symbol}${formatted}M`;
    }

    if (compact && Math.abs(numericAmount) >= 1000) {
      const compactValue = numericAmount / 1000;
      const formatted = new Intl.NumberFormat('tr-TR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(compactValue);
      const symbol = showSymbol ? this.getCurrencySymbol(currency) : '';
      return `${symbol}${formatted}K`;
    }

    switch (currency) {
      case 'TRY':
        // Turkish Lira: "1.234,56 ₺" format
        const formattedTRY = new Intl.NumberFormat('tr-TR', {
          minimumFractionDigits: decimalPlaces,
          maximumFractionDigits: decimalPlaces,
        }).format(numericAmount);
        return showSymbol ? `${formattedTRY} ₺` : formattedTRY;

      case 'USD':
        // US Dollar: "$1,234.56" format
        const formattedUSD = new Intl.NumberFormat('en-US', {
          minimumFractionDigits: decimalPlaces,
          maximumFractionDigits: decimalPlaces,
        }).format(numericAmount);
        return showSymbol ? `$${formattedUSD}` : formattedUSD;

      case 'EUR':
        // Euro: "€1,234.56" format
        const formattedEUR = new Intl.NumberFormat('en-US', {
          minimumFractionDigits: decimalPlaces,
          maximumFractionDigits: decimalPlaces,
        }).format(numericAmount);
        return showSymbol ? `€${formattedEUR}` : formattedEUR;

      default:
        return numericAmount.toFixed(decimalPlaces);
    }
  }

  /**
   * Get currency symbol without formatting
   */
  static getCurrencySymbol(currency: 'TRY' | 'USD' | 'EUR'): string {
    switch (currency) {
      case 'TRY':
        return '₺';
      case 'USD':
        return '$';
      case 'EUR':
        return '€';
      default:
        return '';
    }
  }

  /**
   * Format multiple currency fields in a data object
   */
  static formatDataWithCurrency(data: any[], currencyFields: CurrencyField[]): any[] {
    return data.map(item => {
      const formattedItem = { ...item };
      
      currencyFields.forEach(({ field, currency }) => {
        if (formattedItem[field] !== null && formattedItem[field] !== undefined) {
          formattedItem[`${field}_formatted`] = this.formatCurrency(formattedItem[field], { currency });
        }
      });

      return formattedItem;
    });
  }

  /**
   * Auto-detect currency type from field name or context
   */
  static detectCurrencyFromField(fieldName: string, record: any): 'TRY' | 'USD' | 'EUR' {
    // Check record's doviz field first
    if (record?.doviz) {
      switch (record.doviz.toUpperCase()) {
        case 'TL':
        case 'TRY':
          return 'TRY';
        case 'USD':
          return 'USD';
        case 'EUR':
          return 'EUR';
      }
    }

    // Check field name for currency indicators
    const fieldLower = fieldName.toLowerCase();
    if (fieldLower.includes('usd') || fieldLower.includes('dollar')) return 'USD';
    if (fieldLower.includes('eur') || fieldLower.includes('euro')) return 'EUR';
    
    // Default to TRY for Turkish business applications
    return 'TRY';
  }

  /**
   * Get currency fields configuration for different table types
   */
  static getCurrencyFieldsConfig(tableName: string): CurrencyField[] {
    switch (tableName) {
      case 'raw_cariler':
        return [
          { field: 'risk_limiti', currency: 'TRY' }
        ];

      case 'raw_satislar':
        return [
          { field: 'alis', currency: 'TRY' },
          { field: 'satis', currency: 'TRY' },
          { field: 'usd_alis', currency: 'USD' },
          { field: 'usd_satis', currency: 'USD' },
          { field: 'satis_tutar', currency: 'TRY' },
          { field: 'b_kar', currency: 'TRY' },
          { field: 'toplam_kar', currency: 'TRY' }
        ];

      case 'raw_alislar':
        return [
          { field: 'alis', currency: 'TRY' },
          { field: 'usd_alis', currency: 'USD' },
          { field: 'alis_tutar', currency: 'TRY' }
        ];

      case 'raw_stoklar':
        return [
          { field: 'alis_fiyat', currency: 'TRY' },
          { field: 'satis_fiyat', currency: 'TRY' }
        ];

      case 'raw_envanter':
        return [
          { field: 'alis_fiyat', currency: 'TRY' },
          { field: 'satis_fiyat', currency: 'TRY' }
        ];

      default:
        return [];
    }
  }

  /**
   * Parse formatted currency string back to number
   */
  static parseCurrency(formattedValue: string): number {
    if (!formattedValue || typeof formattedValue !== 'string') return 0;

    // Remove currency symbols and normalize
    const cleaned = formattedValue
      .replace(/[₺$€]/g, '')
      .replace(/\s/g, '')
      .replace(/[KM]$/i, '')
      .trim();

    // Handle multipliers
    let multiplier = 1;
    if (formattedValue.toUpperCase().endsWith('K')) {
      multiplier = 1000;
    } else if (formattedValue.toUpperCase().endsWith('M')) {
      multiplier = 1000000;
    }

    // Handle Turkish format (1.234,56)
    if (cleaned.includes(',') && cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      const normalized = cleaned.replace(/\./g, '').replace(',', '.');
      return (parseFloat(normalized) || 0) * multiplier;
    }

    // Handle US/EU format (1,234.56)
    const normalized = cleaned.replace(/,/g, '');
    return (parseFloat(normalized) || 0) * multiplier;
  }

  /**
   * Format percentage values
   */
  static formatPercentage(value: number | string | null | undefined, decimalPlaces: number = 2): string {
    if (value === null || value === undefined) return '0,00%';
    
    const numericValue = typeof value === 'string' ? parseFloat(value) : value;
    
    if (isNaN(numericValue)) return '0,00%';

    return new Intl.NumberFormat('tr-TR', {
      style: 'percent',
      minimumFractionDigits: decimalPlaces,
      maximumFractionDigits: decimalPlaces,
    }).format(numericValue / 100);
  }

  /**
   * Format numbers with Turkish locale
   */
  static formatNumber(value: number | string | null | undefined, decimalPlaces: number = 0): string {
    if (value === null || value === undefined) return '0';
    
    const numericValue = typeof value === 'string' ? parseFloat(value) : value;
    
    if (isNaN(numericValue)) return '0';

    return new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: decimalPlaces,
      maximumFractionDigits: decimalPlaces,
    }).format(numericValue);
  }

  /**
   * Smart currency formatter that handles different currency fields automatically
   */
  static formatCurrencyField(value: any, fieldName: string, record: any): string {
    if (value === null || value === undefined) return '-';
    
    const numericValue = typeof value === 'string' ? parseFloat(value) : value;
    if (isNaN(numericValue)) return '-';

    // Detect currency type from field name or record
    const currency = this.detectCurrencyFromField(fieldName, record);
    
    return this.formatCurrency(numericValue, { currency });
  }
}

export default CurrencyFormatter;