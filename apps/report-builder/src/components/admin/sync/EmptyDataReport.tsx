'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  FileText, 
  Download, 
  Filter, 
  AlertCircle, 
  Calendar,
  Database,
  Search,
  RefreshCw
} from 'lucide-react';

interface EmptyDataRecord {
  year: number;
  quarter: number;
  tableName: 'satislar' | 'alislar';
  recordCount: number;
  attemptDate: string;
  url: string;
  responseTime?: number;
}

interface EmptyDataReportProps {
  emptyUrls: EmptyDataRecord[];
  isLoading?: boolean;
  onRefresh?: () => void;
  onExport?: (filteredData: EmptyDataRecord[]) => void;
}

const TABLE_DISPLAY_NAMES = {
  'alislar': 'Alışlar',
  'satislar': 'Satışlar'
};

export function EmptyDataReport({ 
  emptyUrls, 
  isLoading = false, 
  onRefresh, 
  onExport 
}: EmptyDataReportProps) {
  const [filterYear, setFilterYear] = useState<string>('all');
  const [filterTable, setFilterTable] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Get unique years for filter
  const uniqueYears = Array.from(new Set(emptyUrls.map(record => record.year)))
    .sort((a, b) => b - a);

  // Apply filters
  const filteredData = emptyUrls.filter(record => {
    const yearMatch = filterYear === 'all' || record.year.toString() === filterYear;
    const tableMatch = filterTable === 'all' || record.tableName === filterTable;
    const searchMatch = searchTerm === '' || 
      record.url.toLowerCase().includes(searchTerm.toLowerCase()) ||
      `${record.year}Q${record.quarter}`.toLowerCase().includes(searchTerm.toLowerCase());
    
    return yearMatch && tableMatch && searchMatch;
  });

  // Group by table for statistics
  const statisticsByTable = filteredData.reduce((acc, record) => {
    if (!acc[record.tableName]) {
      acc[record.tableName] = [];
    }
    acc[record.tableName].push(record);
    return acc;
  }, {} as Record<string, EmptyDataRecord[]>);

  // Get data start suggestions
  const getDataStartSuggestion = (tableName: 'satislar' | 'alislar') => {
    const tableData = emptyUrls
      .filter(r => r.tableName === tableName)
      .sort((a, b) => a.year - b.year || a.quarter - b.quarter);
    
    if (tableData.length === 0) return null;
    
    const firstEmpty = tableData[0];
    return {
      firstEmptyYear: firstEmpty.year,
      firstEmptyQuarter: firstEmpty.quarter,
      suggestion: `${TABLE_DISPLAY_NAMES[tableName]} verileri ${firstEmpty.year + 1} yılından itibaren mevcut olabilir`
    };
  };

  const handleExport = () => {
    if (onExport) {
      onExport(filteredData);
    } else {
      // Default export as CSV
      const csvContent = [
        ['Yıl', 'Çeyrek', 'Tablo', 'Kayıt Sayısı', 'Deneme Tarihi', 'URL'],
        ...filteredData.map(record => [
          record.year,
          `Q${record.quarter}`,
          TABLE_DISPLAY_NAMES[record.tableName],
          record.recordCount,
          new Date(record.attemptDate).toLocaleDateString('tr-TR'),
          record.url
        ])
      ].map(row => row.join(',')).join('\n');
      
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `empty-data-report-${new Date().getTime()}.csv`;
      link.click();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with Statistics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-orange-600" />
              Boş Veri Raporu
            </span>
            <div className="flex items-center gap-2">
              {onRefresh && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onRefresh}
                  disabled={isLoading}
                >
                  <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                  Yenile
                </Button>
              )}
              <Button
                variant="default"
                size="sm"
                onClick={handleExport}
                disabled={filteredData.length === 0}
              >
                <Download className="w-4 h-4 mr-2" />
                Dışa Aktar ({filteredData.length})
              </Button>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="text-center p-4 bg-orange-50 rounded-lg">
              <div className="text-2xl font-bold text-orange-600">
                {filteredData.length}
              </div>
              <div className="text-sm text-orange-800">Boş Çeyrek</div>
            </div>
            
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">
                {uniqueYears.length}
              </div>
              <div className="text-sm text-blue-800">Etkilenen Yıl</div>
            </div>
            
            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <div className="text-2xl font-bold text-purple-600">
                {Object.keys(statisticsByTable).length}
              </div>
              <div className="text-sm text-purple-800">Etkilenen Tablo</div>
            </div>
          </div>

          {/* Data Start Suggestions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(['alislar', 'satislar'] as const).map(tableName => {
              const suggestion = getDataStartSuggestion(tableName);
              return suggestion ? (
                <div key={tableName} className="p-3 bg-green-50 border border-green-200 rounded-lg">
                  <div className="flex items-center gap-2 mb-1">
                    <Database className="w-4 h-4 text-green-600" />
                    <span className="font-medium text-green-800">
                      {TABLE_DISPLAY_NAMES[tableName]}
                    </span>
                  </div>
                  <p className="text-sm text-green-700">{suggestion.suggestion}</p>
                </div>
              ) : null;
            })}
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="w-5 h-5" />
            Filtreler
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Year Filter */}
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">
                Yıl
              </label>
              <Select value={filterYear} onValueChange={setFilterYear}>
                <SelectTrigger>
                  <SelectValue placeholder="Tüm yıllar" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tüm Yıllar</SelectItem>
                  {uniqueYears.map(year => (
                    <SelectItem key={year} value={year.toString()}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Table Filter */}
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">
                Tablo
              </label>
              <Select value={filterTable} onValueChange={setFilterTable}>
                <SelectTrigger>
                  <SelectValue placeholder="Tüm tablolar" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tüm Tablolar</SelectItem>
                  <SelectItem value="alislar">Alışlar</SelectItem>
                  <SelectItem value="satislar">Satışlar</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Search */}
            <div className="md:col-span-2">
              <label className="text-sm font-medium text-gray-700 mb-1 block">
                Arama
              </label>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <Input
                  placeholder="Çeyrek (örn: 2015Q3) veya URL ara..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Boş Veri Kayıtları
            </span>
            <Badge variant="outline">
              {filteredData.length} / {emptyUrls.length} kayıt
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filteredData.length > 0 ? (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {filteredData.map((record, index) => (
                <div 
                  key={`${record.year}-${record.quarter}-${record.tableName}-${index}`}
                  className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50"
                >
                  <div className="flex items-center gap-4">
                    <div className="text-center">
                      <Badge variant="outline" className="text-xs">
                        {record.year}Q{record.quarter}
                      </Badge>
                      <p className="text-xs text-gray-500 mt-1">
                        {TABLE_DISPLAY_NAMES[record.tableName]}
                      </p>
                    </div>
                    
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">
                        {record.recordCount} kayıt bulundu
                      </p>
                      <p className="text-xs text-gray-500">
                        {new Date(record.attemptDate).toLocaleString('tr-TR')}
                      </p>
                      {record.responseTime && (
                        <p className="text-xs text-gray-400">
                          Yanıt süresi: {record.responseTime}ms
                        </p>
                      )}
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <Badge 
                      variant="secondary" 
                      className="bg-orange-100 text-orange-800"
                    >
                      <AlertCircle className="w-3 h-3 mr-1" />
                      Boş
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <AlertCircle className="w-16 h-16 mx-auto mb-4 text-gray-400" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                Boş Veri Kaydı Bulunamadı
              </h3>
              <p className="text-gray-600">
                {emptyUrls.length === 0 
                  ? 'Henüz boş veri raporu oluşturulmamış'
                  : 'Seçilen filtrelere uygun kayıt bulunamadı'
                }
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}