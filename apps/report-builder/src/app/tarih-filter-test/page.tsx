"use client"

import * as React from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { MultiDateFilter, DateFilterState } from "@/components/ui/multi-date-filter"
import { DateRangePicker } from "@/components/ui/date-range-picker"
import { DateRange, formatDateRangeTurkish, createDateRange } from "@/lib/date-utils"

export default function TarihFilterTestPage() {
  const [multiFilterState, setMultiFilterState] = React.useState<DateFilterState>({
    mode: "range"
  })
  const [singleDateRange, setSingleDateRange] = React.useState<DateRange | undefined>(
    createDateRange(new Date(), new Date())
  )

  const handleMultiFilterChange = React.useCallback((filter: DateFilterState) => {
    setMultiFilterState(filter)
    console.log("Multi Filter State:", filter)
  }, [])

  const handleSingleDateRangeChange = React.useCallback((range: DateRange | undefined) => {
    setSingleDateRange(range)
    console.log("Single Date Range:", range)
  }, [])

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">
            Tarih Filtreleme Test Sayfası
          </h1>
          <p className="text-muted-foreground">
            Phase 4 Quarter & Week Selection - Advanced 75 quarters (2007-2025) and 52-week ISO selection system
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Multi Date Filter Component */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">MultiDateFilter Bileşeni</CardTitle>
              <CardDescription>
                4 farklı mod: Aralık, Hızlı Seçim (8 seçenek), Çeyrek (75 adet), Hafta (52 adet)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <MultiDateFilter
                value={multiFilterState}
                onChange={handleMultiFilterChange}
                className="w-full"
              />
              
              <div className="p-4 bg-muted rounded-lg">
                <div className="text-sm font-medium mb-2">Debug Bilgisi:</div>
                <div className="text-xs space-y-1">
                  <div><strong>Mod:</strong> {multiFilterState.mode}</div>
                  <div><strong>Hızlı Seçim:</strong> {multiFilterState.quickRange || 'Yok'}</div>
                  <div><strong>Çeyrek ID:</strong> {multiFilterState.quarterId || 'Yok'}</div>
                  <div><strong>Hafta ID:</strong> {multiFilterState.weekId || 'Yok'}</div>
                  {multiFilterState.quarterYear && (
                    <div><strong>Çeyrek (Legacy):</strong> {multiFilterState.quarterYear} - Q{multiFilterState.quarterNumber}</div>
                  )}
                  {multiFilterState.weekYear && (
                    <div><strong>Hafta (Legacy):</strong> {multiFilterState.weekYear}/{(multiFilterState.weekMonth ?? 0) + 1} - Hafta {multiFilterState.weekNumber}</div>
                  )}
                  {multiFilterState.dateRange?.from && multiFilterState.dateRange?.to && (
                    <div><strong>Tarih Aralığı:</strong> {formatDateRangeTurkish(multiFilterState.dateRange)}</div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Single Date Range Picker Component */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">DateRangePicker Bileşeni</CardTitle>
              <CardDescription>
                Tek kullanımlık tarih aralığı seçici
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <DateRangePicker
                date={singleDateRange}
                onDateChange={handleSingleDateRangeChange}
                placeholder="Tarih aralığı seçin..."
                className="w-full"
              />
              
              <div className="p-4 bg-muted rounded-lg">
                <div className="text-sm font-medium mb-2">Seçilen Aralık:</div>
                <div className="text-sm">
                  {singleDateRange?.from && singleDateRange?.to ? 
                    formatDateRangeTurkish(singleDateRange) : 
                    'Tarih aralığı seçilmedi'
                  }
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Font & UI Test Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Exo Font & UI Test</CardTitle>
            <CardDescription>
              14px base font, Turkish characters, responsive design test
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                <h3 className="font-semibold">Font Weights</h3>
                <div className="space-y-1 text-sm">
                  <div className="font-light">300 - Light (Açık)</div>
                  <div className="font-normal">400 - Normal (Normal)</div>
                  <div className="font-medium">500 - Medium (Orta)</div>
                  <div className="font-semibold">600 - Semibold (Kalın)</div>
                  <div className="font-bold">700 - Bold (Çok Kalın)</div>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold">Turkish Characters</h3>
                <div className="space-y-1 text-sm">
                  <div>çÇ - ğĞ - ıI - İi - öÖ</div>
                  <div>şŞ - üÜ - Türkçe karakterler</div>
                  <div>Başlangıç - Bitiş - Çeyrek</div>
                  <div>Aralık - Seçim - Filtre</div>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold">Font Sizes</h3>
                <div className="space-y-1">
                  <div className="text-xs">12px - Extra Small (XS)</div>
                  <div className="text-sm">14px - Small (SM)</div>
                  <div className="text-lg">15px - Large (LG)</div>
                  <div className="text-xl">16px - Extra Large (XL)</div>
                  <div className="text-2xl">18px - 2X Large (2XL)</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                <h3 className="font-semibold">Component Integration Test</h3>
                <DateRangePicker
                  date={createDateRange(new Date(2024, 0, 1), new Date(2024, 0, 31))}
                  placeholder="Ocak 2024 test aralığı"
                  disabled={false}
                />
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold">Inline Calendar Test</h3>
                <DateRangePicker
                  date={singleDateRange}
                  onDateChange={handleSingleDateRangeChange}
                  placeholder="Direct calendar interaction"
                  disabled={false}
                  inline={true}
                />
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold">Responsive Test</h3>
                <p className="text-sm text-muted-foreground">
                  Bu sayfa mobil ve masaüstü cihazlarda test edilmelidir.
                  Exo font ailesi tüm cihazlarda tutarlı görünmelidir.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Technical Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Teknik Bilgiler</CardTitle>
            <CardDescription>
              Phase 4 implementation details - Advanced Quarter & Week Systems
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h4 className="font-medium">Implemented Components</h4>
                <ul className="text-sm space-y-1 text-muted-foreground">
                  <li>✅ DateRangePicker with Turkish locale</li>
                  <li>✅ MultiDateFilter with 4 modes</li>
                  <li>✅ Turkish date utilities</li>
                  <li>✅ shadcn/ui Calendar integration</li>
                  <li>✅ Exo font compatibility</li>
                  <li>✅ Mobile responsive design</li>
                </ul>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium">Features</h4>
                <ul className="text-sm space-y-1 text-muted-foreground">
                  <li>• Turkish month/day names</li>
                  <li>• Date bounds: 2007-2025</li>
                  <li>• dd/MM/yyyy format</li>
                  <li>• Dynamic quarter selection (75 quarters)</li>
                  <li>• ISO week selection (52 weeks)</li>
                  <li>• Enhanced quick selections (8 options)</li>
                  <li>• Current period highlighting</li>
                  <li>• Turkish month abbreviations</li>
                  <li>• State management with new IDs</li>
                  <li>• TypeScript interfaces</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}