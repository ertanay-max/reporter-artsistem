"use client"

import * as React from "react"
import { CalendarIcon } from "lucide-react"
import { format } from "date-fns"
import { tr } from 'date-fns/locale'
import { DayPicker } from "react-day-picker"
import { DateRange as DayPickerDateRange } from "react-day-picker"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { 
  formatDateRangeTurkish, 
  isValidDateRange,
  MIN_DATE,
  MAX_DATE,
  TURKISH_MONTHS,
  TURKISH_DAYS,
  DateRange
} from "@/lib/date-utils"

interface DateRangePickerProps {
  className?: string
  date?: DateRange
  onDateChange?: (date: DateRange | undefined) => void
  placeholder?: string
  disabled?: boolean
  align?: "start" | "center" | "end"
  inline?: boolean // New prop to show calendar inline without popover
}

export function DateRangePicker({
  className,
  date,
  onDateChange,
  placeholder = "Tarih aralığı seçin",
  disabled = false,
  align = "start",
  inline = false,
}: DateRangePickerProps) {
  const [isOpen, setIsOpen] = React.useState(false)

  const handleSelect = React.useCallback((range: DayPickerDateRange | undefined) => {
    // Convert DayPickerDateRange to our DateRange type
    const convertedRange: DateRange | undefined = range ? {
      from: range.from,
      to: range.to
    } : undefined
    
    onDateChange?.(convertedRange)
    
    // Close popover when both dates are selected and they are different (only if not inline)
    if (range?.from && range?.to && range.from !== range.to && !inline) {
      setIsOpen(false)
    }
  }, [onDateChange, inline])

  const displayText = React.useMemo(() => {
    if (!date?.from) {
      return placeholder
    }

    if (date.from && !date.to) {
      return `${format(date.from, "dd/MM/yyyy")} - ...`
    }

    if (date.from && date.to) {
      return formatDateRangeTurkish(date)
    }

    return placeholder
  }, [date, placeholder])

  // Custom Turkish localization for react-day-picker
  const turkishLocale = React.useMemo(() => ({
    ...tr,
    localize: {
      ...tr.localize,
      month: (monthIndex: number) => TURKISH_MONTHS[monthIndex],
      day: (dayIndex: number) => TURKISH_DAYS[dayIndex]
    }
  }), [])

  // Render inline calendar if inline prop is true
  if (inline) {
    return (
      <div className={cn("w-full", className)}>
        <div className="flex items-center justify-between mb-3">
          <div className="text-sm font-medium text-foreground">
            {displayText}
          </div>
          {date?.from && date?.to && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              onClick={() => handleSelect(undefined)}
              disabled={disabled}
            >
              Temizle
            </Button>
          )}
        </div>
        
        <Calendar
          initialFocus
          mode="range"
          defaultMonth={date?.from}
          selected={date ? { from: date.from, to: date.to } as DayPickerDateRange : undefined}
          onSelect={handleSelect}
          numberOfMonths={2}
          locale={turkishLocale}
          disabled={(dateToCheck) => 
            disabled ||
            dateToCheck < MIN_DATE || 
            dateToCheck > MAX_DATE
          }
          className="border-0"
          classNames={{
            months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
            month: "space-y-4",
            caption: "flex justify-center pt-1 relative items-center text-sm font-medium",
            caption_label: "text-sm font-medium",
            nav: "space-x-1 flex items-center",
            nav_button: "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100",
            nav_button_previous: "absolute left-1",
            nav_button_next: "absolute right-1",
            table: "w-full border-collapse space-y-1",
            head_row: "flex",
            head_cell: "text-muted-foreground rounded-md w-8 font-normal text-xs text-center",
            row: "flex w-full mt-2",
            cell: cn(
              "relative p-0 text-center text-sm focus-within:relative focus-within:z-20",
              "[&:has([aria-selected])]:bg-accent",
              "[&:has([aria-selected].day-range-end)]:rounded-r-md",
              "[&:has([aria-selected].day-outside)]:bg-accent/50"
            ),
            day: cn(
              "h-8 w-8 p-0 font-normal aria-selected:opacity-100 text-sm",
              "hover:bg-accent hover:text-accent-foreground",
              "focus:bg-accent focus:text-accent-foreground"
            ),
            day_selected: "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground",
            day_today: "bg-accent text-accent-foreground font-medium",
            day_outside: "text-muted-foreground opacity-50",
            day_disabled: "text-muted-foreground opacity-50 cursor-not-allowed",
            day_range_middle: "aria-selected:bg-accent aria-selected:text-accent-foreground",
            day_hidden: "invisible",
          }}
        />
        
        {date?.from && date?.to && (
          <div className="mt-3 p-2 bg-muted rounded-md">
            <div className="text-xs text-muted-foreground mb-1">
              Seçilen Aralık:
            </div>
            <div className="text-sm font-medium">
              {formatDateRangeTurkish(date)}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={cn("grid gap-2", className)}>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            id="date"
            variant="outline"
            className={cn(
              "w-full justify-start text-left font-normal h-9 text-sm",
              !date && "text-muted-foreground"
            )}
            disabled={disabled}
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            {displayText}
          </Button>
        </PopoverTrigger>
        <PopoverContent 
          className="w-auto p-0" 
          align={align}
          side="bottom"
        >
          <div className="p-3">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-medium text-foreground">
                Tarih Aralığı Seçin
              </div>
              {date?.from && date?.to && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs"
                  onClick={() => handleSelect(undefined)}
                >
                  Temizle
                </Button>
              )}
            </div>
            
            <Calendar
              initialFocus
              mode="range"
              defaultMonth={date?.from}
              selected={date ? { from: date.from, to: date.to } as DayPickerDateRange : undefined}
              onSelect={handleSelect}
              numberOfMonths={2}
              locale={turkishLocale}
              disabled={(date) => 
                date < MIN_DATE || 
                date > MAX_DATE
              }
              className="border-0"
              classNames={{
                months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
                month: "space-y-4",
                caption: "flex justify-center pt-1 relative items-center text-sm font-medium",
                caption_label: "text-sm font-medium",
                nav: "space-x-1 flex items-center",
                nav_button: "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100",
                nav_button_previous: "absolute left-1",
                nav_button_next: "absolute right-1",
                table: "w-full border-collapse space-y-1",
                head_row: "flex",
                head_cell: "text-muted-foreground rounded-md w-8 font-normal text-xs text-center",
                row: "flex w-full mt-2",
                cell: cn(
                  "relative p-0 text-center text-sm focus-within:relative focus-within:z-20",
                  "[&:has([aria-selected])]:bg-accent",
                  "[&:has([aria-selected].day-range-end)]:rounded-r-md",
                  "[&:has([aria-selected].day-outside)]:bg-accent/50"
                ),
                day: cn(
                  "h-8 w-8 p-0 font-normal aria-selected:opacity-100 text-sm",
                  "hover:bg-accent hover:text-accent-foreground",
                  "focus:bg-accent focus:text-accent-foreground"
                ),
                day_selected: "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground",
                day_today: "bg-accent text-accent-foreground font-medium",
                day_outside: "text-muted-foreground opacity-50",
                day_disabled: "text-muted-foreground opacity-50 cursor-not-allowed",
                day_range_middle: "aria-selected:bg-accent aria-selected:text-accent-foreground",
                day_hidden: "invisible",
              }}
            />
            
            {date?.from && date?.to && (
              <div className="mt-3 p-2 bg-muted rounded-md">
                <div className="text-xs text-muted-foreground mb-1">
                  Seçilen Aralık:
                </div>
                <div className="text-sm font-medium">
                  {formatDateRangeTurkish(date)}
                </div>
              </div>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}

export default DateRangePicker