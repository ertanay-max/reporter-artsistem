"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface StockMasterData {
  id: string
  stokKod: string
  stokAd: string
  stokGrup: string
  birim: string
  stoDovizCinsi: "USD" | "TL" | "EUR" // sto_doviz_cinsi field
  alisFiyat: number
  satisFiyat: number
  kdvOrani: number
  barkod: string
  ureticiKod: string
  aciklama: string
  durum: "active" | "passive" | "discontinued"
  kategori: string
  olusturmaTarihi: string
  sonGuncelleme: string
}

interface DataState {
  data: StockMasterData[]
  loading: boolean
  error: string | null
  totalRecords: number
  currentPage: number
  recordsPerPage: number
}

interface FilterState {
  searchTerm: string
  selectedCategory: string
  selectedCurrency: string
  selectedStatus: string
}

// Mock data for demonstration
const mockStockMasterData: StockMasterData[] = [
  {
    id: "1",
    stokKod: "STK001",
    stokAd: "Bilgisayar Monitörü 24\" LED",
    stokGrup: "Elektronik",
    birim: "ADET",
    stoDovizCinsi: "USD",
    alisFiyat: 220.00,
    satisFiyat: 280.00,
    kdvOrani: 18,
    barkod: "1234567890123",
    ureticiKod: "MON24LED01",
    aciklama: "24 inç LED monitör, Full HD çözünürlük",
    durum: "active",
    kategori: "Elektronik",
    olusturmaTarihi: "2024-01-01",
    sonGuncelleme: "2024-01-15"
  },
  {
    id: "2",
    stokKod: "STK002",
    stokAd: "Ofis Sandalyesi Ergonomik",
    stokGrup: "Mobilya",
    birim: "ADET",
    stoDovizCinsi: "EUR",
    alisFiyat: 150.00,
    satisFiyat: 200.00,
    kdvOrani: 18,
    barkod: "2345678901234",
    ureticiKod: "CHAIR-ERG-01",
    aciklama: "Ergonomik ofis sandalyesi, ayarlanabilir yükseklik",
    durum: "active",
    kategori: "Mobilya",
    olusturmaTarihi: "2024-01-02",
    sonGuncelleme: "2024-01-16"
  },
  {
    id: "3",
    stokKod: "STK003",
    stokAd: "Yazıcı Kartuşu HP 304XL Siyah",
    stokGrup: "Sarf Malzeme",
    birim: "ADET",
    stoDovizCinsi: "TL",
    alisFiyat: 85.00,
    satisFiyat: 120.00,
    kdvOrani: 18,
    barkod: "3456789012345",
    ureticiKod: "HP304XL-BK",
    aciklama: "HP yazıcılar için uyumlu siyah kartuş",
    durum: "active",
    kategori: "Sarf Malzeme",
    olusturmaTarihi: "2024-01-03",
    sonGuncelleme: "2024-01-17"
  },
  {
    id: "4",
    stokKod: "STK004",
    stokAd: "Masaüstü Bilgisayar Core i7",
    stokGrup: "Bilgisayar",
    birim: "ADET",
    stoDovizCinsi: "USD",
    alisFiyat: 750.00,
    satisFiyat: 950.00,
    kdvOrani: 18,
    barkod: "4567890123456",
    ureticiKod: "PC-I7-16GB",
    aciklama: "Intel Core i7, 16GB RAM, 512GB SSD",
    durum: "active",
    kategori: "Bilgisayar",
    olusturmaTarihi: "2024-01-04",
    sonGuncelleme: "2024-01-18"
  },
  {
    id: "5",
    stokKod: "STK005",
    stokAd: "Eski Model Tablet",
    stokGrup: "Elektronik",
    birim: "ADET",
    stoDovizCinsi: "USD",
    alisFiyat: 200.00,
    satisFiyat: 250.00,
    kdvOrani: 18,
    barkod: "5678901234567",
    ureticiKod: "TAB-OLD-01",
    aciklama: "Eski model tablet, artık üretilmiyor",
    durum: "discontinued",
    kategori: "Elektronik",
    olusturmaTarihi: "2023-06-01",
    sonGuncelleme: "2024-01-01"
  }
]

export default function StockMasterDataPage() {
  const [dataState, setDataState] = useState<DataState>({
    data: [],
    loading: false,
    error: null,
    totalRecords: 0,
    currentPage: 1,
    recordsPerPage: 50
  })

  const [filterState, setFilterState] = useState<FilterState>({
    searchTerm: "",
    selectedCategory: "all",
    selectedCurrency: "all",
    selectedStatus: "all"
  })

  const fetchStockMasterData = async () => {
    setDataState(prev => ({ 
      ...prev, 
      loading: true, 
      error: null 
    }))

    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1500))

      // Simulate successful data fetch
      setDataState(prev => ({
        ...prev,
        data: mockStockMasterData,
        totalRecords: mockStockMasterData.length,
        loading: false
      }))
    } catch (error) {
      setDataState(prev => ({
        ...prev,
        loading: false,
        error: "Stok kartı verileri alınırken hata oluştu"
      }))
    }
  }

  const exportToDatabase = async () => {
    if (dataState.data.length === 0) return

    setDataState(prev => ({ ...prev, loading: true }))
    
    try {
      // Simulate database export
      await new Promise(resolve => setTimeout(resolve, 2000))
      alert("Veriler başarıyla veritabanına aktarıldı!")
    } catch (error) {
      alert("Veritabanına aktarım sırasında hata oluştu!")
    } finally {
      setDataState(prev => ({ ...prev, loading: false }))
    }
  }

  const getStatusBadge = (durum: string) => {
    switch (durum) {
      case "active":
        return <Badge variant="default">Aktif</Badge>
      case "passive":
        return <Badge variant="secondary">Pasif</Badge>
      case "discontinued":
        return <Badge variant="destructive">Durmuş</Badge>
      default:
        return <Badge variant="outline">{durum}</Badge>
    }
  }

  const getCurrencyBadge = (stoDovizCinsi: string) => {
    const variants = {
      USD: "secondary",
      EUR: "outline",
      TL: "default"
    }
    return (
      <Badge variant={variants[stoDovizCinsi as keyof typeof variants] || "outline"}>
        {stoDovizCinsi}
      </Badge>
    )
  }

  // Filter data based on search and filters
  const filteredData = dataState.data.filter(item => {
    const searchMatch = 
      item.stokKod.toLowerCase().includes(filterState.searchTerm.toLowerCase()) ||
      item.stokAd.toLowerCase().includes(filterState.searchTerm.toLowerCase()) ||
      item.barkod.includes(filterState.searchTerm) ||
      item.ureticiKod.toLowerCase().includes(filterState.searchTerm.toLowerCase())

    const categoryMatch = filterState.selectedCategory === "all" || item.kategori === filterState.selectedCategory
    const currencyMatch = filterState.selectedCurrency === "all" || item.stoDovizCinsi === filterState.selectedCurrency
    const statusMatch = filterState.selectedStatus === "all" || item.durum === filterState.selectedStatus

    return searchMatch && categoryMatch && currencyMatch && statusMatch
  })

  // Get unique categories for filter
  const uniqueCategories = Array.from(new Set(dataState.data.map(item => item.kategori)))

  // Calculate statistics
  const totalProducts = dataState.data.length
  const activeProducts = dataState.data.filter(item => item.durum === "active").length
  const discontinuedProducts = dataState.data.filter(item => item.durum === "discontinued").length

  const profitMargins = dataState.data.map(item => {
    const margin = ((item.satisFiyat - item.alisFiyat) / item.alisFiyat) * 100
    return { ...item, margin }
  })

  const averageMargin = profitMargins.reduce((sum, item) => sum + item.margin, 0) / profitMargins.length || 0

  return (
    <div className="container mx-auto p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">Stok Kartı Verileri</h1>
        <p className="text-muted-foreground mt-2">
          ERP sisteminden ürün bilgilerini çekin ve para birimi göstergelerini (sto_doviz_cinsi) görüntüleyin
        </p>
      </div>

      {/* Controls */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Veri İşlemleri ve Filtreleme</CardTitle>
          <CardDescription>
            Stok kartı verilerini çekin, filtreleyin ve arama yapın
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Arama</label>
              <Input
                placeholder="Stok kodu, adı, barkod veya üretici kodu..."
                value={filterState.searchTerm}
                onChange={(e) => setFilterState(prev => ({ ...prev, searchTerm: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Kategori</label>
              <Select value={filterState.selectedCategory} onValueChange={(value) => setFilterState(prev => ({ ...prev, selectedCategory: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Kategori seç" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tüm Kategoriler</SelectItem>
                  {uniqueCategories.map(category => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Para Birimi</label>
              <Select value={filterState.selectedCurrency} onValueChange={(value) => setFilterState(prev => ({ ...prev, selectedCurrency: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Para birimi seç" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tüm Para Birimleri</SelectItem>
                  <SelectItem value="TL">Türk Lirası (TL)</SelectItem>
                  <SelectItem value="USD">Amerikan Doları (USD)</SelectItem>
                  <SelectItem value="EUR">Euro (EUR)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Durum</label>
              <Select value={filterState.selectedStatus} onValueChange={(value) => setFilterState(prev => ({ ...prev, selectedStatus: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Durum seç" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tüm Durumlar</SelectItem>
                  <SelectItem value="active">Aktif</SelectItem>
                  <SelectItem value="passive">Pasif</SelectItem>
                  <SelectItem value="discontinued">Durmuş</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end gap-2">
              <Button 
                onClick={fetchStockMasterData} 
                disabled={dataState.loading}
                className="min-w-[120px]"
              >
                {dataState.loading ? "Yükleniyor..." : "Verileri Çek"}
              </Button>
              <Button
                onClick={exportToDatabase}
                disabled={dataState.loading || dataState.data.length === 0}
                variant="outline"
              >
                Veritabanına Aktar
              </Button>
            </div>

            {filteredData.length > 0 && (
              <div className="flex items-end">
                <Badge variant="secondary">
                  {filteredData.length} / {dataState.data.length} kayıt
                </Badge>
              </div>
            )}
          </div>

          {/* Statistics */}
          {dataState.data.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4">
              <div className="p-4 border rounded-lg">
                <div className="text-2xl font-bold">{totalProducts}</div>
                <div className="text-sm text-muted-foreground">Toplam Ürün</div>
              </div>
              <div className="p-4 border rounded-lg">
                <div className="text-2xl font-bold text-green-600 dark:text-green-400">{activeProducts}</div>
                <div className="text-sm text-muted-foreground">Aktif Ürün</div>
              </div>
              <div className="p-4 border rounded-lg">
                <div className="text-2xl font-bold text-destructive">{discontinuedProducts}</div>
                <div className="text-sm text-muted-foreground">Durmuş Ürün</div>
              </div>
              <div className="p-4 border rounded-lg">
                <div className="text-2xl font-bold text-primary">
                  %{averageMargin.toFixed(1)}
                </div>
                <div className="text-sm text-muted-foreground">Ortalama Kar Marjı</div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Error Display */}
      {dataState.error && (
        <Alert variant="destructive" className="mb-6">
          <AlertTitle>Hata</AlertTitle>
          <AlertDescription>{dataState.error}</AlertDescription>
        </Alert>
      )}

      {/* Data Table */}
      {filteredData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Stok Kartı Detayları</CardTitle>
            <CardDescription>
              Ürün bilgileri ve para birimi göstergeleri (sto_doviz_cinsi)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Stok Kodu</TableHead>
                    <TableHead>Stok Adı</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead>Birim</TableHead>
                    <TableHead>Para Birimi</TableHead>
                    <TableHead>Alış Fiyatı</TableHead>
                    <TableHead>Satış Fiyatı</TableHead>
                    <TableHead>Kar Marjı</TableHead>
                    <TableHead>KDV %</TableHead>
                    <TableHead>Barkod</TableHead>
                    <TableHead>Üretici Kodu</TableHead>
                    <TableHead>Son Güncelleme</TableHead>
                    <TableHead>Durum</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredData.map((item) => {
                    const margin = ((item.satisFiyat - item.alisFiyat) / item.alisFiyat) * 100
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.stokKod}</TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">{item.stokAd}</div>
                            <div className="text-xs text-muted-foreground">{item.aciklama}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{item.kategori}</Badge>
                        </TableCell>
                        <TableCell>{item.birim}</TableCell>
                        <TableCell>{getCurrencyBadge(item.stoDovizCinsi)}</TableCell>
                        <TableCell className="text-right">
                          {item.stoDovizCinsi === 'TL' ? '₺' : item.stoDovizCinsi === 'USD' ? '$' : '€'}
                          {item.alisFiyat.toLocaleString("tr-TR", { 
                            minimumFractionDigits: 2, 
                            maximumFractionDigits: 2 
                          })}
                        </TableCell>
                        <TableCell className="text-right">
                          {item.stoDovizCinsi === 'TL' ? '₺' : item.stoDovizCinsi === 'USD' ? '$' : '€'}
                          {item.satisFiyat.toLocaleString("tr-TR", { 
                            minimumFractionDigits: 2, 
                            maximumFractionDigits: 2 
                          })}
                        </TableCell>
                        <TableCell className="text-right">
                          <span className={margin > 30 ? "text-green-600 dark:text-green-400 font-medium" : margin < 10 ? "text-destructive" : ""}>
                            %{margin.toFixed(1)}
                          </span>
                        </TableCell>
                        <TableCell className="text-center">%{item.kdvOrani}</TableCell>
                        <TableCell className="font-mono text-xs">{item.barkod}</TableCell>
                        <TableCell className="font-mono text-xs">{item.ureticiKod}</TableCell>
                        <TableCell>
                          {new Date(item.sonGuncelleme).toLocaleDateString("tr-TR")}
                        </TableCell>
                        <TableCell>{getStatusBadge(item.durum)}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Pagination Info */}
            <div className="flex items-center justify-between space-x-2 py-4">
              <div className="text-sm text-muted-foreground">
                {filteredData.length} kayıt gösteriliyor
              </div>
              <div className="text-sm text-muted-foreground">
                Sayfa {dataState.currentPage} / {Math.ceil(dataState.totalRecords / dataState.recordsPerPage)}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty State */}
      {!dataState.loading && filteredData.length === 0 && !dataState.error && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            {dataState.data.length === 0 ? (
              <>
                <p className="text-muted-foreground">Henüz stok kartı verisi yok</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Verileri çekmek için "Verileri Çek" butonuna tıklayın
                </p>
              </>
            ) : (
              <>
                <p className="text-muted-foreground">Filtrelere uygun kayıt bulunamadı</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Arama terimini veya filtreleri değiştirmeyi deneyin
                </p>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}