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
import { fetchCariler, type PaginationParams, type CariItem } from '@/lib/api-client';
import { generatePaginationText } from '@/lib/turkish-utils';
import { TableLoading } from '@/components/ui/loading';
import { APIError } from '@/components/ui/error';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';

export default function CarilerPage() {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [searchTerm, setSearchTerm] = useState('');

  const queryParams: PaginationParams = {
    page: currentPage,
    limit: pageSize,
    search: searchTerm || undefined,
  };

  const { data, isLoading, error, isError } = useQuery({
    queryKey: ['cariler', queryParams],
    queryFn: () => fetchCariler(queryParams),
    keepPreviousData: true,
  });

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1); // Reset to first page when searching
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
          <h1 className="text-lg font-semibold mb-1">RAW_CARILER</h1>
          <p className="text-sm text-muted-foreground mb-3">
            Ham cari verileri - 7 iş kolonu (cari_kod, cari_unvan, cari_vdaire_no, cari_temsilci_kodu, adr_il, cari_doviz_cinsi, sync_status)
          </p>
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
                    <TableRow>
                      <TableHead className="px-2 py-1 text-xs font-medium">Cari Kodu</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Cari Unvan</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Vergi Daire No</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Temsilci Kodu</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Adres İl</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Döviz Cinsi</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Sync Durumu</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data?.data?.map((cari: CariItem, index: number) => (
                      <TableRow key={index} className="h-7">
                        <TableCell className="px-2 py-0.5 text-xs font-medium">
                          {cari.cari_kod || '-'}
                        </TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">
                          {cari.cari_unvan || '-'}
                        </TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">
                          {cari.cari_vdaire_no || '-'}
                        </TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">
                          {cari.cari_temsilci_kodu || '-'}
                        </TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">
                          {cari.adr_il || '-'}
                        </TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">
                          {cari.cari_doviz_cinsi || '-'}
                        </TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">
                          {cari.sync_status || '-'}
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
                  <span className="text-xs text-muted-foreground px-2">
                    {currentPage} / {data?.totalPages || 1}
                  </span>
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