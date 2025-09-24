/**
 * Excel Export Utility for Turkish Business Applications
 * Handles Excel file generation with proper formatting
 */

import { TableColumn } from './types';
import CurrencyFormatter from './currency-formatter';

export interface ExcelExportOptions {
  filename?: string;
  sheetName?: string;
  includeHeaders?: boolean;
  formatCurrency?: boolean;
  companyName?: string;
  reportTitle?: string;
  generatedDate?: string;
}

export class ExcelExporter {
  /**
   * Export data to CSV format (fallback for Excel)
   */
  static exportToCSV<T>(
    data: T[],
    columns: TableColumn<T>[],
    options: ExcelExportOptions = {}
  ): void {
    const {
      filename = 'export.csv',
      includeHeaders = true,
      formatCurrency = true
    } = options;

    // Create CSV content
    let csvContent = '';
    
    // Add headers if requested
    if (includeHeaders) {
      const headers = columns.map(col => `"${col.title}"`).join(',');
      csvContent += headers + '\n';
    }

    // Add data rows
    data.forEach(row => {
      const rowData = columns.map(column => {
        const value = row[column.key];
        
        // Handle null/undefined values
        if (value === null || value === undefined) {
          return '""';
        }

        // Format currency fields if enabled
        if (formatCurrency && this.isCurrencyField(String(column.key))) {
          const formatted = CurrencyFormatter.formatCurrencyField(value, String(column.key), row);
          return `"${formatted}"`;
        }

        // Format numbers
        if (typeof value === 'number') {
          return `"${CurrencyFormatter.formatNumber(value)}"`;
        }

        // Handle dates
        if (typeof value === 'string' && this.isDateField(String(column.key))) {
          const date = new Date(value);
          if (!isNaN(date.getTime())) {
            return `"${date.toLocaleDateString('tr-TR')}"`;
          }
        }

        // Escape quotes and wrap in quotes
        const stringValue = String(value).replace(/"/g, '""');
        return `"${stringValue}"`;
      }).join(',');
      
      csvContent += rowData + '\n';
    });

    // Create and download file
    this.downloadFile(csvContent, filename, 'text/csv;charset=utf-8;');
  }

  /**
   * Export data to Excel format using HTML table (basic Excel support)
   */
  static exportToExcel<T>(
    data: T[],
    columns: TableColumn<T>[],
    options: ExcelExportOptions = {}
  ): void {
    const {
      filename = 'export.xlsx',
      sheetName = 'Veri',
      includeHeaders = true,
      formatCurrency = true,
      companyName = 'Reporter Artsistem',
      reportTitle = 'Veri Raporu',
      generatedDate = new Date().toLocaleDateString('tr-TR')
    } = options;

    // Create HTML table content for Excel
    let htmlContent = `
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            table { border-collapse: collapse; width: 100%; font-family: Arial, sans-serif; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; font-weight: bold; }
            .currency { text-align: right; }
            .number { text-align: right; }
            .center { text-align: center; }
            .header { font-size: 18px; font-weight: bold; margin-bottom: 10px; }
            .meta { font-size: 12px; color: #666; margin-bottom: 20px; }
          </style>
        </head>
        <body>
          <div class="header">${companyName}</div>
          <div class="header">${reportTitle}</div>
          <div class="meta">Oluşturulma Tarihi: ${generatedDate}</div>
          <div class="meta">Toplam Kayıt: ${data.length}</div>
          
          <table>
    `;

    // Add headers
    if (includeHeaders) {
      htmlContent += '<thead><tr>';
      columns.forEach(column => {
        htmlContent += `<th>${column.title}</th>`;
      });
      htmlContent += '</tr></thead>';
    }

    // Add data rows
    htmlContent += '<tbody>';
    data.forEach(row => {
      htmlContent += '<tr>';
      columns.forEach(column => {
        const value = row[column.key];
        let cellContent = '';
        let cellClass = '';

        // Handle null/undefined values
        if (value === null || value === undefined) {
          cellContent = '-';
        }
        // Format currency fields
        else if (formatCurrency && this.isCurrencyField(String(column.key))) {
          cellContent = CurrencyFormatter.formatCurrencyField(value, String(column.key), row);
          cellClass = 'currency';
        }
        // Format numbers
        else if (typeof value === 'number') {
          cellContent = CurrencyFormatter.formatNumber(value);
          cellClass = 'number';
        }
        // Handle dates
        else if (typeof value === 'string' && this.isDateField(String(column.key))) {
          const date = new Date(value);
          if (!isNaN(date.getTime())) {
            cellContent = date.toLocaleDateString('tr-TR');
          } else {
            cellContent = String(value);
          }
          cellClass = 'center';
        }
        // Default string handling
        else {
          cellContent = String(value);
        }

        // Apply column alignment
        if (column.align === 'center') cellClass = 'center';
        else if (column.align === 'right') cellClass = 'number';

        htmlContent += `<td class="${cellClass}">${cellContent}</td>`;
      });
      htmlContent += '</tr>';
    });

    htmlContent += `
          </tbody>
        </table>
      </body>
    </html>
    `;

    // Create and download file
    this.downloadFile(htmlContent, filename, 'application/vnd.ms-excel;charset=utf-8;');
  }

  /**
   * Generate summary statistics for the data
   */
  static generateSummary<T>(data: T[], columns: TableColumn<T>[]): Record<string, any> {
    const summary: Record<string, any> = {
      totalRecords: data.length,
      generatedAt: new Date().toISOString()
    };

    // Calculate sums for currency fields
    columns.forEach(column => {
      const fieldKey = String(column.key);
      if (this.isCurrencyField(fieldKey)) {
        const sum = data.reduce((total, row) => {
          const value = row[column.key];
          return total + (typeof value === 'number' ? value : 0);
        }, 0);
        summary[`${fieldKey}_total`] = sum;
      }
    });

    return summary;
  }

  /**
   * Check if a field is a currency field
   */
  private static isCurrencyField(fieldName: string): boolean {
    const currencyFields = [
      'alis', 'satis', 'usd_alis', 'usd_satis', 'satis_tutar', 
      'b_kar', 'toplam_kar', 'alis_tutar', 'alis_fiyat', 'satis_fiyat',
      'risk_limiti', 'tutar', 'fiyat', 'kar'
    ];
    return currencyFields.some(field => fieldName.toLowerCase().includes(field));
  }

  /**
   * Check if a field is a date field
   */
  private static isDateField(fieldName: string): boolean {
    const dateFields = ['tarih', 'date', 'created_at', 'updated_at', 'vade'];
    return dateFields.some(field => fieldName.toLowerCase().includes(field));
  }

  /**
   * Download file to user's device
   */
  private static downloadFile(content: string, filename: string, mimeType: string): void {
    // Add BOM for UTF-8 encoding (especially important for Turkish characters)
    const BOM = '\uFEFF';
    const blob = new Blob([BOM + content], { type: mimeType });
    
    // Create download link
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    
    // Trigger download
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    // Clean up
    URL.revokeObjectURL(link.href);
  }

  /**
   * Export data with automatic format detection
   */
  static exportData<T>(
    format: 'excel' | 'csv' | 'pdf',
    data: T[],
    columns: TableColumn<T>[],
    options: ExcelExportOptions = {}
  ): void {
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    const baseFilename = options.filename?.replace(/\.[^/.]+$/, "") || 'export';
    
    switch (format) {
      case 'excel':
        this.exportToExcel(data, columns, {
          ...options,
          filename: `${baseFilename}_${timestamp}.xlsx`
        });
        break;
      case 'csv':
        this.exportToCSV(data, columns, {
          ...options,
          filename: `${baseFilename}_${timestamp}.csv`
        });
        break;
      case 'pdf':
        // PDF export would require a more complex implementation
        // For now, fall back to Excel format
        console.warn('PDF export not yet implemented, using Excel format');
        this.exportToExcel(data, columns, {
          ...options,
          filename: `${baseFilename}_${timestamp}.xlsx`
        });
        break;
      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  }
}

export default ExcelExporter;