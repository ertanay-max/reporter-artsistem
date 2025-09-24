/**
 * Currency Formatting Utility for Turkish Business Applications
 * Reporter Artsistem - Currency formatting based on Turkish business standards
 */

export interface CurrencyFormatOptions {
  currency: 'TRY' | 'USD' | 'EUR';
  decimalPlaces?: number;
  showSymbol?: boolean;
}

export interface CurrencyField {
  field: string;
  currency: 'TRY' | 'USD' | 'EUR';
}

export class CurrencyFormatter {
  /**
   * Format a number as currency based on Turkish business standards
   */
  static formatCurrency(amount: number | string, options: CurrencyFormatOptions): string {
    const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
    
    if (isNaN(numericAmount)) {
      return '0,00';
    }

    const { currency, decimalPlaces = 2, showSymbol = true } = options;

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
   * Get currency fields configuration for different table types
   */
  static getCurrencyFieldsConfig(tableName: string): CurrencyField[] {
    switch (tableName) {
      case 'raw_cariler':
        return []; // No currency fields in customer table

      case 'raw_satislar':
        return [
          { field: 'satis_tutar', currency: 'TRY' },
          { field: 'toplam_kar', currency: 'TRY' },
          { field: 'birim_fiyat', currency: 'TRY' }
        ];

      case 'raw_alislar':
        return [
          { field: 'alis_tutar', currency: 'TRY' },
          { field: 'birim_fiyat', currency: 'TRY' }
        ];

      case 'raw_stoklar':
        return [
          { field: 'satis_fiyat', currency: 'TRY' },
          { field: 'alis_fiyat', currency: 'TRY' }
        ];

      case 'raw_envanter':
        return [
          { field: 'birim_maliyet', currency: 'TRY' },
          { field: 'toplam_deger', currency: 'TRY' }
        ];

      default:
        return [];
    }
  }

  /**
   * Detect currency type from a field value or context
   */
  static detectCurrencyType(value: any, context?: string): 'TRY' | 'USD' | 'EUR' {
    // Default to TRY for Turkish business applications
    if (!context) return 'TRY';

    // Check if context contains currency indicators
    const contextLower = context.toLowerCase();
    if (contextLower.includes('usd') || contextLower.includes('dollar')) return 'USD';
    if (contextLower.includes('eur') || contextLower.includes('euro')) return 'EUR';
    
    return 'TRY';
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
      .trim();

    // Handle Turkish format (1.234,56)
    if (cleaned.includes(',') && cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      const normalized = cleaned.replace(/\./g, '').replace(',', '.');
      return parseFloat(normalized) || 0;
    }

    // Handle US/EU format (1,234.56)
    const normalized = cleaned.replace(/,/g, '');
    return parseFloat(normalized) || 0;
  }

  /**
   * Format percentage values
   */
  static formatPercentage(value: number | string, decimalPlaces: number = 2): string {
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
  static formatNumber(value: number | string, decimalPlaces: number = 0): string {
    const numericValue = typeof value === 'string' ? parseFloat(value) : value;
    
    if (isNaN(numericValue)) return '0';

    return new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: decimalPlaces,
      maximumFractionDigits: decimalPlaces,
    }).format(numericValue);
  }
}

export default CurrencyFormatter;