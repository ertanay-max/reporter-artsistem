'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DataTableLayout } from '@/components/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { fetchAlislar, type PaginationParams, type AlisItem, type ApiResponse } from '@/lib/api-client';
import { generatePaginationText, formatTurkishMoney, formatCurrencyAmount, formatQuantity } from '@/lib/turkish-utils';
import { exportAlislarToExcel } from '@/lib/excel-utils';
import { ExportButton } from '@/components/ui/export-button';
import { TableLoading } from '@/components/ui/loading';
import { APIError } from '@/components/ui/error';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';

export default function AlislarPage() {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [searchTerm, setSearchTerm] = useState('');
  const [pageInputValue, setPageInputValue] = useState('');

  const queryParams: PaginationParams = {
    page: currentPage,
    limit: pageSize,
    search: searchTerm || undefined,
  };

  const { data, isLoading, error, isError } = useQuery<ApiResponse<AlisItem>>({
    queryKey: ['alislar', queryParams],
    queryFn: () => fetchAlislar(queryParams),
    placeholderData: (previousData) => previousData,
  });

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
  };

  const handlePageInputChange = (page: number) => {
    const totalPages = data?.totalPages || 1;
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
      setPageInputValue('');
    } else {
      // Reset input if invalid
      setPageInputValue('');
    }
  };

  const handlePageInputKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const pageNum = parseInt(pageInputValue);
      if (!isNaN(pageNum)) {
        handlePageInputChange(pageNum);
      } else {
        setPageInputValue('');
      }
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1); // Reset to first page when searching
  };

  const handleExport = async () => {
    if (!data?.data || data.data.length === 0) {
      throw new Error('No data to export');
    }
    exportAlislarToExcel(data.data);
  };

  if (isError) {
    return (
      <DataTableLayout>
        <APIError 
          apiUrl={process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3000'}
          onRetry={() => window.location.reload()}
        />
      </DataTableLayout>
    );
  }

  return (
    <DataTableLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-lg font-semibold mb-1">Alışlar</h1>
        </div>

        {/* Search and Controls */}
        <div className="p-2 border rounded">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-muted-foreground h-3 w-3" />
                <Input
                  placeholder="Ara..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 h-8 text-xs"
                />
              </div>
            </div>
            <ExportButton 
              onExport={handleExport} 
              disabled={!data?.data || data.data.length === 0} 
            />
            <Select value={pageSize.toString()} onValueChange={(value) => {
              setPageSize(Number(value));
              setCurrentPage(1);
            }}>
              <SelectTrigger className="w-20 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="50">50</SelectItem>
                <SelectItem value="100">100</SelectItem>
                <SelectItem value="200">200</SelectItem>
              </SelectContent>
            </Select>
          </form>
        </div>

        {/* Table */}
        <div className="border rounded">
          {isLoading ? (
            <TableLoading />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="h-8">
                      <TableHead className="px-2 py-1 text-xs font-medium">DB</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Dönem</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Yıl</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Ay</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Tarih</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Seri</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Sira</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">FT Seri</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">FT Sira</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">EF No</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Cari Kod</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Cari Adı</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Stok Kod</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Stok Adı</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Temel Kategori</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kategori 1</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kategori 2</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kategori 3</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kat 4</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kat 5</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Marka</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Miktar</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Alış</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">AL Tutar</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">AL Döviz</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Orj</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Stok Döviz</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Orjinal Toplam</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Vade</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">USD Toplam</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data?.data?.map((alis: AlisItem, index: number) => (
                      <TableRow key={index} className="h-7">
                        <TableCell className="px-2 py-0.5 text-xs">{alis.db || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.donem || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{alis.yil || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{alis.ay || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.tarih || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.seri || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{alis.sira || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.fT_SERI || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{alis.fT_SIRA || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.eF_NO || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs font-medium">{alis.carI_KOD || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.carI_ADI || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs font-medium">{alis.stoK_KOD || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.stoK_ADI || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.temeL_KATEGORI || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.kaT1 || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.kaT2 || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.kaT3 || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.kaT4 || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.kaT5 || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.marka || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{formatQuantity(alis.miktar)}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{formatCurrencyAmount(alis.aliş, alis.aL_DOVIZ || '')}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{formatCurrencyAmount(alis.aL_TUTAR, alis.aL_DOVIZ || '')}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.aL_DOVIZ || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{formatCurrencyAmount(alis.orj, alis.stoK_DOVIZ || '')}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.stoK_DOVIZ || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{formatCurrencyAmount(alis.orjinaL_TOPLAM, alis.stoK_DOVIZ || '')}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{alis.vade || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{formatCurrencyAmount(alis.usD_TOPLAM, 'USD')}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              <div className="p-2 border-t flex items-center justify-between">
                <div className="text-xs text-muted-foreground">
                  {data && generatePaginationText(currentPage, pageSize, data.total)}
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1 || isLoading}
                    className="h-7 px-2 text-xs"
                  >
                    <ChevronLeft className="h-3 w-3" />
                  </Button>
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      min="1"
                      max={data?.totalPages || 1}
                      value={pageInputValue}
                      onChange={(e) => setPageInputValue(e.target.value)}
                      onKeyPress={handlePageInputKeyPress}
                      placeholder={currentPage.toString()}
                      className="w-15 h-7 px-2 text-xs text-center"
                    />
                    <span className="text-xs text-muted-foreground">
                      / {data?.totalPages || 1}
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={!data || currentPage >= data.totalPages || isLoading}
                    className="h-7 px-2 text-xs"
                  >
                    <ChevronRight className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </DataTableLayout>
  );
}