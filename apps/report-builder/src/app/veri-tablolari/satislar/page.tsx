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
import { fetchSatislar, type PaginationParams, type SatisItem } from '@/lib/api-client';
import { generatePaginationText } from '@/lib/turkish-utils';
import { TableLoading } from '@/components/ui/loading';
import { APIError } from '@/components/ui/error';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';

export default function SatislarPage() {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [searchTerm, setSearchTerm] = useState('');

  const queryParams: PaginationParams = {
    page: currentPage,
    limit: pageSize,
    search: searchTerm || undefined,
  };

  const { data, isLoading, error, isError } = useQuery({
    queryKey: ['satislar', queryParams],
    queryFn: () => fetchSatislar(queryParams),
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
          <h1 className="text-lg font-semibold mb-1">RAW_SATISLAR</h1>
          <p className="text-sm text-muted-foreground mb-3">
            Ham satış verileri - 40 iş kolonu (seri, fatNo, tarih, yil, ay, gun, vade, carI_KODU, carI_UNVANI, satici, temsilci, marka, temelKat, kat1, kat2, kat3, kat4, kat5, stoK_KODU, stoK_ADI, miktar, doviz, alis, satis, usD_ALIS, usD_SATIS, satiS_TUTAR, b_KAR, toplaM_KAR, kaynak, vkn, sevK_ILCE, sevK_IL, sevK_ULKE, carI_ILCE, carI_IL, carI_ULKE, depO_NO, stH_ADR_NO, tesliM_TURU)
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
                    <TableRow className="h-8">
                      <TableHead className="px-2 py-1 text-xs font-medium">Seri</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Fat No</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Tarih</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Yıl</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Ay</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Gün</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Vade</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Cari Kodu</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Cari Unvanı</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Satıcı</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Temsilci</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Marka</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Temel Kat</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kat 1</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kat 2</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kat 3</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kat 4</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kat 5</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Stok Kodu</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Stok Adı</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Miktar</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Döviz</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Alış</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Satış</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">USD Alış</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">USD Satış</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Satış Tutar</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">B Kar</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Toplam Kar</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kaynak</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">VKN</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Sevk İlçe</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Sevk İl</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Sevk Ülke</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Cari İlçe</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Cari İl</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Cari Ülke</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Depo No</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Sth Adr No</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Teslim Turu</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data?.data?.map((satis: SatisItem, index: number) => (
                      <TableRow key={index} className="h-7">
                        <TableCell className="px-2 py-0.5 text-xs">{satis.seri || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs font-medium">{satis.fatNo || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.tarih || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{satis.yil || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{satis.ay || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{satis.gun || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.vade || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.carI_KODU || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.carI_UNVANI || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.satici || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.temsilci || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.marka || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.temelKat || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.kat1 || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.kat2 || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.kat3 || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.kat4 || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.kat5 || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.stoK_KODU || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.stoK_ADI || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{typeof satis.miktar === 'number' ? satis.miktar.toFixed(2) : '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.doviz || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{typeof satis.alis === 'number' ? satis.alis.toFixed(4) : '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{typeof satis.satis === 'number' ? satis.satis.toFixed(4) : '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{typeof satis.usD_ALIS === 'number' ? satis.usD_ALIS.toFixed(4) : '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{typeof satis.usD_SATIS === 'number' ? satis.usD_SATIS.toFixed(4) : '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{typeof satis.satiS_TUTAR === 'number' ? satis.satiS_TUTAR.toFixed(2) : '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{typeof satis.b_KAR === 'number' ? satis.b_KAR.toFixed(2) : '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs text-right">{typeof satis.toplaM_KAR === 'number' ? satis.toplaM_KAR.toFixed(2) : '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.kaynak || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.vkn || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.sevK_ILCE || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.sevK_IL || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.sevK_ULKE || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.carI_ILCE || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.carI_IL || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.carI_ULKE || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.depO_NO || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.stH_ADR_NO || '-'}</TableCell>
                        <TableCell className="px-2 py-0.5 text-xs">{satis.tesliM_TURU || '-'}</TableCell>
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