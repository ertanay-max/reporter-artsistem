"use client"

import * as React from "react"
import { ChevronDown } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { DateRangePicker } from "@/components/ui/date-range-picker"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { 
  DateRange,
  getQuickDateRanges,
  getAvailableYears,
  getYearQuarters,
  getMonthWeeks,
  formatDateRangeTurkish,
  TURKISH_MONTHS,
  createDateRange,
  getAllQuarters,
  getLast52Weeks,
  Quarter,
  WeekSelection
} from "@/lib/date-utils"

// Filter mode types
export type DateFilterMode = "range" | "quick" | "quarter" | "week"

// Filter state interface
export interface DateFilterState {
  mode: DateFilterMode
  dateRange?: DateRange
  quickRange?: string
  quarterId?: string
  weekId?: string
  // Legacy support
  quarterYear?: number
  quarterNumber?: number
  weekYear?: number
  weekMonth?: number
  weekNumber?: number
}

interface MultiDateFilterProps {
  className?: string
  value?: DateFilterState
  onChange?: (filter: DateFilterState) => void
  disabled?: boolean
}

export function MultiDateFilter({
  className,
  value,
  onChange,
  disabled = false
}: MultiDateFilterProps) {
  const [isOpen, setIsOpen] = React.useState(false)
  const [activeMode, setActiveMode] = React.useState<DateFilterMode>(value?.mode || "range")
  const [activeTab, setActiveTab] = React.useState<string>("range")
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>(value?.dateRange)
  const [quickRange, setQuickRange] = React.useState<string>(value?.quickRange || "")
  const [quarterId, setQuarterId] = React.useState<string>(value?.quarterId || "")
  const [weekId, setWeekId] = React.useState<string>(value?.weekId || "")
  
  // Legacy state for backward compatibility
  const [quarterYear, setQuarterYear] = React.useState<number>(value?.quarterYear || new Date().getFullYear())
  const [quarterNumber, setQuarterNumber] = React.useState<number>(value?.quarterNumber || 1)
  const [weekYear, setWeekYear] = React.useState<number>(value?.weekYear || new Date().getFullYear())
  const [weekMonth, setWeekMonth] = React.useState<number>(value?.weekMonth || new Date().getMonth())
  const [weekNumber, setWeekNumber] = React.useState<number>(value?.weekNumber || 1)

  // Notify parent of changes
  const notifyChange = React.useCallback((updates: Partial<DateFilterState>) => {
    const newState: DateFilterState = {
      mode: activeMode,
      dateRange,
      quickRange,
      quarterId,
      weekId,
      quarterYear,
      quarterNumber,
      weekYear,
      weekMonth,
      weekNumber,
      ...updates
    }
    onChange?.(newState)
  }, [activeMode, dateRange, quickRange, quarterId, weekId, quarterYear, quarterNumber, weekYear, weekMonth, weekNumber, onChange])

  // Handle mode change
  const handleModeChange = React.useCallback((mode: DateFilterMode) => {
    setActiveMode(mode)
    notifyChange({ mode })
  }, [notifyChange])

  // Auto-close popover helper
  const closePopover = React.useCallback(() => {
    setIsOpen(false)
  }, [])

  // Handle date range change
  const handleDateRangeChange = React.useCallback((range: DateRange | undefined) => {
    setDateRange(range)
    setActiveMode("range")
    notifyChange({ mode: "range", dateRange: range })
    if (range?.from && range?.to) {
      closePopover()
    }
  }, [notifyChange, closePopover])

  // Handle quick range change
  const handleQuickRangeChange = React.useCallback((value: string) => {
    setQuickRange(value)
    const quickRanges = getQuickDateRanges()
    const selected = quickRanges.find(r => r.key === value)
    if (selected) {
      const range = createDateRange(selected.start, selected.end)
      notifyChange({ mode: "quick", quickRange: value, dateRange: range })
      closePopover()
    }
  }, [notifyChange, closePopover])

  // Handle quarter change
  const handleQuarterChange = React.useCallback((quarterId: string) => {
    setQuarterId(quarterId)
    
    const allQuarters = getAllQuarters()
    const selectedQuarter = allQuarters.find(q => q.id === quarterId)
    if (selectedQuarter) {
      const range = createDateRange(selectedQuarter.start, selectedQuarter.end)
      // Also update legacy state for backward compatibility
      setQuarterYear(selectedQuarter.year)
      setQuarterNumber(selectedQuarter.quarter)
      notifyChange({ 
        mode: "quarter",
        quarterId, 
        dateRange: range, 
        quarterYear: selectedQuarter.year, 
        quarterNumber: selectedQuarter.quarter 
      })
      closePopover()
    }
  }, [notifyChange, closePopover])
  
  // Legacy quarter change handler
  const handleLegacyQuarterChange = React.useCallback((year: number, quarter: number) => {
    setQuarterYear(year)
    setQuarterNumber(quarter)
    
    const quarters = getYearQuarters(year)
    const selectedQuarter = quarters.find(q => q.quarter === quarter)
    if (selectedQuarter) {
      const range = createDateRange(selectedQuarter.start, selectedQuarter.end)
      notifyChange({ quarterYear: year, quarterNumber: quarter, dateRange: range })
    }
  }, [notifyChange])

  // Handle week change
  const handleWeekChange = React.useCallback((weekId: string) => {
    setWeekId(weekId)
    
    const allWeeks = getLast52Weeks()
    const selectedWeek = allWeeks.find(w => w.id === weekId)
    if (selectedWeek) {
      const range = createDateRange(selectedWeek.start, selectedWeek.end)
      // Also update legacy state for backward compatibility
      setWeekYear(selectedWeek.year)
      setWeekMonth(selectedWeek.start.getMonth())
      setWeekNumber(selectedWeek.weekNumber)
      notifyChange({ 
        mode: "week",
        weekId, 
        dateRange: range,
        weekYear: selectedWeek.year,
        weekMonth: selectedWeek.start.getMonth(),
        weekNumber: selectedWeek.weekNumber
      })
      closePopover()
    }
  }, [notifyChange, closePopover])
  
  // Legacy week change handler
  const handleLegacyWeekChange = React.useCallback((year: number, month: number, week: number) => {
    setWeekYear(year)
    setWeekMonth(month)
    setWeekNumber(week)
    
    const weeks = getMonthWeeks(year, month)
    const selectedWeek = weeks.find(w => w.weekNumber === week)
    if (selectedWeek) {
      const range = createDateRange(selectedWeek.start, selectedWeek.end)
      notifyChange({ weekYear: year, weekMonth: month, weekNumber: week, dateRange: range })
    }
  }, [notifyChange])

  // Get available data
  const availableYears = React.useMemo(() => getAvailableYears(), [])
  const quickRanges = React.useMemo(() => getQuickDateRanges(), [])
  const allQuarters = React.useMemo(() => getAllQuarters(), [])
  const allWeeks = React.useMemo(() => getLast52Weeks(), [])
  
  // Legacy data for backward compatibility
  const quarterOptions = React.useMemo(() => getYearQuarters(quarterYear), [quarterYear])
  const weekOptions = React.useMemo(() => getMonthWeeks(weekYear, weekMonth), [weekYear, weekMonth])

  // Get compact button display text
  const getButtonDisplayText = React.useCallback(() => {
    if (!dateRange?.from || !dateRange?.to) {
      return "Tarih seçiniz..."
    }
    return formatDateRangeTurkish(dateRange)
  }, [dateRange])

  return (
    <div className={cn("w-full", className)}>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={isOpen}
            className="w-full justify-between text-left font-normal"
            disabled={disabled}
          >
            <span className="truncate">
              {getButtonDisplayText()}
            </span>
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        
        <PopoverContent className="w-full p-3" align="start">
          <Tabs value={activeTab} onValueChange={(tab) => {
            setActiveTab(tab)
            if (tab === "range") setActiveMode("range")
          }} className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="range">Tarih Aralığı</TabsTrigger>
              <TabsTrigger value="quick">Hızlı Seçim</TabsTrigger>
              <TabsTrigger value="quarter">Çeyrek</TabsTrigger>
              <TabsTrigger value="week">Hafta</TabsTrigger>
            </TabsList>
            
            <TabsContent value="range" className="mt-4">
              <DateRangePicker 
                date={dateRange}
                onDateChange={handleDateRangeChange}
                className="w-full"
                disabled={disabled}
              />
            </TabsContent>
            
            <TabsContent value="quick" className="mt-4">
              <div className="grid grid-cols-3 gap-2">
                {quickRanges.map((range) => (
                  <Button
                    key={range.key}
                    variant={quickRange === range.key ? "default" : "outline"}
                    size="sm"
                    className="h-9 text-xs font-medium"
                    onClick={() => {
                      handleQuickRangeChange(range.key)
                      setActiveMode("quick")
                      setActiveTab("quick")
                    }}
                    disabled={disabled}
                  >
                    {range.label}
                  </Button>
                ))}
              </div>
            </TabsContent>
            
            <TabsContent value="quarter" className="mt-4">
              <Select 
                value={quarterId} 
                onValueChange={(value) => {
                  handleQuarterChange(value)
                  setActiveMode("quarter")
                  setActiveTab("quarter")
                }}
                disabled={disabled}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Çeyrek seçin..." />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {allQuarters.map((quarter) => (
                    <SelectItem 
                      key={quarter.id} 
                      value={quarter.id}
                      className={cn(
                        "flex items-center justify-between w-full",
                        quarter.isCurrent && "font-semibold"
                      )}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span>{quarter.name}</span>
                        {quarter.isCurrent && (
                          <span className="text-xs text-muted-foreground ml-2">(Mevcut)</span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-2">
                Toplam {allQuarters.length} çeyrek dönem mevcut.
              </p>
            </TabsContent>
            
            <TabsContent value="week" className="mt-4">
              <Select 
                value={weekId} 
                onValueChange={(value) => {
                  handleWeekChange(value)
                  setActiveMode("week")
                  setActiveTab("week")
                }}
                disabled={disabled}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Hafta seçin..." />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {allWeeks.map((week) => (
                    <SelectItem 
                      key={week.id} 
                      value={week.id}
                      className={cn(
                        "flex items-center justify-between w-full",
                        week.isCurrent && "font-semibold"
                      )}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-sm">{week.name}</span>
                        {week.isCurrent && (
                          <span className="text-xs text-muted-foreground ml-2">(Bu Hafta)</span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-2">
                Son 52 hafta (Pazartesi-Pazar).
              </p>
            </TabsContent>
          </Tabs>
        </PopoverContent>
      </Popover>
    </div>
  )
}

export default MultiDateFilter