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
import { fetchStoklar, type PaginationParams, type StokItem } from '@/lib/api-client';
import { generatePaginationText } from '@/lib/turkish-utils';
import { exportStoklarToExcel } from '@/lib/excel-utils';
import { ExportButton } from '@/components/ui/export-button';
import { TableLoading } from '@/components/ui/loading';
import { APIError } from '@/components/ui/error';
import { MultiDateFilter, DateFilterState } from '@/components/ui/multi-date-filter';
import { MultiSelectBrand, Brand } from '@/components/ui/multi-select-brand';
import { MultiSelectCari, Cari } from '@/components/ui/multi-select-cari';
import { MultiSelectCategory, Category } from '@/components/ui/multi-select-category';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';

export default function StoklarPage() {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [searchTerm, setSearchTerm] = useState('');
  const [pageInputValue, setPageInputValue] = useState('');
  
  // Filter states
  const [dateFilter, setDateFilter] = useState<DateFilterState>();
  const [selectedBrands, setSelectedBrands] = useState<Brand[]>([]);
  const [selectedCariler, setSelectedCariler] = useState<Cari[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<Category[]>([]);

  const queryParams: PaginationParams = {
    page: currentPage,
    limit: pageSize,
    search: searchTerm || undefined,
  };

  const { data, isLoading, error, isError } = useQuery({
    queryKey: ['stoklar', queryParams],
    queryFn: () => fetchStoklar(queryParams),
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
    exportStoklarToExcel(data.data);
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
      <div className="space-y-3">
        {/* Controls */}
        <div className="p-2 border rounded">
          <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-0.5">
            {/* Tarih Filter - EN SOLDA */}
            <div className="shrink-0">
              <MultiDateFilter
                value={dateFilter}
                onChange={setDateFilter}
                className="w-96"
              />
            </div>
            
            {/* Marka Filter */}
            <div className="shrink-0">
              <MultiSelectBrand
                selectedBrands={selectedBrands}
                onBrandsChange={setSelectedBrands}
              />
            </div>
            
            {/* Cari Filter */}
            <div className="shrink-0">
              <MultiSelectCari
                selectedCariler={selectedCariler}
                onCarilerChange={setSelectedCariler}
                className="w-96"
              />
            </div>
            
            {/* Kategori Filter */}
            <div className="shrink-0">
              <MultiSelectCategory
                selectedCategories={selectedCategories}
                onCategoriesChange={setSelectedCategories}
                selectedBrands={selectedBrands}
                selectedCariler={selectedCariler}
                className="w-60"
              />
            </div>
            
            {/* Arama */}
            <div className="flex-1 min-w-32">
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
            
            {/* Export & PageSize */}
            <div className="flex items-center gap-1 ml-auto">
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
            </div>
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
                      <TableHead className="px-2 py-1 text-xs font-medium">Stok Kodu</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Stok Adı</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Üretici Kodu</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Barkod</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Marka</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Döviz</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Ürün Sor Kod</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kategori 1</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kategori 2</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kategori 3</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data?.data?.map((stok: StokItem, index: number) => (
                      <TableRow key={index} className="h-7">
                        <TableCell className="px-2 py-0.5 text-xs font-medium">
                          {stok.sto_kod || '-'}
                        </TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">
                          {stok.sto_isim || '-'}
                        </TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">
                          {stok.sto_uretici_kodu || '-'}
                        </TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">
                          {stok.bar_kodu || '-'}
                        </TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">
                          {stok.sto_marka || '-'}
                        </TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">
                          {stok.sto_doviz_cinsi || '-'}
                        </TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">
                          {stok.sto_urun_sorkod || '-'}
                        </TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">
                          {stok.sto_kat1_adi || '-'}
                        </TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">
                          {stok.sto_kat2_adi || '-'}
                        </TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">
                          {stok.sto_kat3_adi || '-'}
                        </TableCell>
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