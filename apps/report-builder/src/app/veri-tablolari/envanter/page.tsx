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
import { fetchEnvanter, type PaginationParams, type EnvanterItem } from '@/lib/api-client';
import { generatePaginationText } from '@/lib/turkish-utils';
import { TableLoading } from '@/components/ui/loading';
import { APIError } from '@/components/ui/error';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';

export default function EnvanterPage() {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [searchTerm, setSearchTerm] = useState('');

  const queryParams: PaginationParams = {
    page: currentPage,
    limit: pageSize,
    search: searchTerm || undefined,
  };

  const { data, isLoading, error, isError } = useQuery({
    queryKey: ['envanter', queryParams],
    queryFn: () => fetchEnvanter(queryParams),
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
          <h1 className="text-lg font-semibold mb-1">RAW_ENVANTER</h1>
          <p className="text-sm text-muted-foreground mb-3">
            Ham envanter verileri - 46 iş kolonu (stok_kodu, stok_adi, kat1-5, marka, urun_sorumlusu, eldeki_miktar, usd_maliyet, son_alistan_gecen_gun, envanter değerleri, son alış bilgileri, ciro/kar verileri, sipariş verileri, stok dağılım verileri)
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
                      <TableHead className="px-2 py-1 text-xs font-medium">Stok Kodu</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Stok Adı</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kat1</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kat2</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kat3</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kat4</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Kat5</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Marka</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Ürün Sorumlusu</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Eldeki Miktar</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">USD Maliyet</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Son Alıştan Geçen Gün</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Envanter</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Envanter 360</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Envanter 240</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Envanter 120</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Envanter 90</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Envanter 60</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Envanter 45</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Envanter 30</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Son Alış Tarihi</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Son Alış Fiyat</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Son Alış Cari Kodu</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Son Alış Cari</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Son Alış Miktar</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Son Alış Vade</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Ciro 3 Ay Önce</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Kar 3 Ay Önce</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Ciro 2 Ay Önce</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Kar 2 Ay Önce</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Ciro 1 Ay Önce</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Kar 1 Ay Önce</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Ciro Mevcut Ay</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Kar Mevcut Ay</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium">Ith Ics</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Sipariş</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Sat Adet 3 Ay Önce</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Sat Adet 2 Ay Önce</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Sat Adet 1 Ay Önce</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Sat Adet Mevcut Ay</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Sipariş İstanbul</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Sipariş Ankara</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Sipariş Gaziantep</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Sipariş Toplam</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Stok İstanbul</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Stok Ankara</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Stok Gaziantep</TableHead>
                      <TableHead className="px-2 py-1 text-xs font-medium text-right">Stok Toplam</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data?.data?.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={46} className="text-center py-8 text-muted-foreground">
                          {data.total > 0 ? (
                            <div className="space-y-2">
                              <p>Envanter verileri yükleniyor...</p>
                              <p className="text-sm">Toplam {formatTurkishNumber(data.total)} kayıt bulundu, ancak veriler şu anda gösterilemiyor.</p>
                              <p className="text-sm">Lütfen daha sonra tekrar deneyin veya destek ekibi ile iletişime geçin.</p>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <p>Envanter verisi bulunamadı</p>
                              <p className="text-sm">Aradığınız kriterlere uygun envanter kaydı bulunmuyor.</p>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ) : (
                      data?.data?.map((envanter: EnvanterItem, index: number) => (
                        <TableRow key={index} className="h-7">
                          <TableCell className="px-2 py-0.5 text-xs font-medium">{envanter.stok_kodu || '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs">{envanter.stok_adi || '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs">{envanter.kat1 || '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs">{envanter.kat2 || '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs">{envanter.kat3 || '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs">{envanter.kat4 || '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs">{envanter.kat5 || '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs">{envanter.marka || '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs">{envanter.urun_sorumlusu || '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.eldeki_miktar === 'number' ? envanter.eldeki_miktar.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.usd_maliyet === 'number' ? envanter.usd_maliyet.toFixed(4) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.son_alistan_gecen_gun === 'number' ? envanter.son_alistan_gecen_gun.toString() : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.envanter === 'number' ? envanter.envanter.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.envanter_360 === 'number' ? envanter.envanter_360.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.envanter_240 === 'number' ? envanter.envanter_240.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.envanter_120 === 'number' ? envanter.envanter_120.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.envanter_90 === 'number' ? envanter.envanter_90.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.envanter_60 === 'number' ? envanter.envanter_60.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.envanter_45 === 'number' ? envanter.envanter_45.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.envanter_30 === 'number' ? envanter.envanter_30.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs">{envanter.son_alis_tarihi || '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.son_alis_fiyat === 'number' ? envanter.son_alis_fiyat.toFixed(4) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs">{envanter.son_alis_cari_kodu || '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs">{envanter.son_alis_cari || '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.son_alis_miktar === 'number' ? envanter.son_alis_miktar.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs">{envanter.son_alis_vade || '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.ciro_3_ay_once === 'number' ? envanter.ciro_3_ay_once.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.kar_3_ay_once === 'number' ? envanter.kar_3_ay_once.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.ciro_2_ay_once === 'number' ? envanter.ciro_2_ay_once.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.kar_2_ay_once === 'number' ? envanter.kar_2_ay_once.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.ciro_1_ay_once === 'number' ? envanter.ciro_1_ay_once.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.kar_1_ay_once === 'number' ? envanter.kar_1_ay_once.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.ciro_mevcut_ay === 'number' ? envanter.ciro_mevcut_ay.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.kar_mevcut_ay === 'number' ? envanter.kar_mevcut_ay.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs">{envanter.ith_ics || '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.siparis === 'number' ? envanter.siparis.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.sat_adet_3_ay_once === 'number' ? envanter.sat_adet_3_ay_once.toFixed(0) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.sat_adet_2_ay_once === 'number' ? envanter.sat_adet_2_ay_once.toFixed(0) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.sat_adet_1_ay_once === 'number' ? envanter.sat_adet_1_ay_once.toFixed(0) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.sat_adet_mevcut_ay === 'number' ? envanter.sat_adet_mevcut_ay.toFixed(0) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.siparis_istanbul === 'number' ? envanter.siparis_istanbul.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.siparis_ankara === 'number' ? envanter.siparis_ankara.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.siparis_gaziantep === 'number' ? envanter.siparis_gaziantep.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.siparis_toplam === 'number' ? envanter.siparis_toplam.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.stok_istanbul === 'number' ? envanter.stok_istanbul.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.stok_ankara === 'number' ? envanter.stok_ankara.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.stok_gaziantep === 'number' ? envanter.stok_gaziantep.toFixed(2) : '-'}</TableCell>
                          <TableCell className="px-2 py-0.5 text-xs text-right">{typeof envanter.stok_toplam === 'number' ? envanter.stok_toplam.toFixed(2) : '-'}</TableCell>
                        </TableRow>
                      ))
                    )}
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