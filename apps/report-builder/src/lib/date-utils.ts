import { format, parse, isValid, startOfWeek, endOfWeek, startOfQuarter, endOfQuarter, addDays, isAfter, isBefore, isWithinInterval, startOfMonth, endOfMonth } from 'date-fns';
import { tr } from 'date-fns/locale';

// Turkish month and day names
export const TURKISH_MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];

export const TURKISH_DAYS = [
  'Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'
];

export const TURKISH_DAYS_FULL = [
  'Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'
];

// Turkish month abbreviations for quarter/week display
export const TURKISH_MONTH_ABBR = [
  'Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz',
  'Tem', 'Ağu', 'Eyl', 'Eka', 'Kas', 'Ara'
];

// Date bounds for the application (2007-2025)
export const MIN_DATE = new Date(2007, 0, 1);
export const MAX_DATE = new Date(2025, 11, 31);

/**
 * Formats a date to Turkish format (dd/MM/yyyy)
 */
export function formatDateTurkish(date: Date | null | undefined): string {
  if (!date || !isValid(date)) return '';
  return format(date, 'dd/MM/yyyy');
}

/**
 * Formats a date to Turkish long format (1 Ocak 2023, Pazar)
 */
export function formatDateTurkishLong(date: Date | null | undefined): string {
  if (!date || !isValid(date)) return '';
  return format(date, 'd MMMM yyyy, EEEE', { locale: tr });
}

/**
 * Formats a date to display month and year in Turkish (Ocak 2023)
 */
export function formatMonthYearTurkish(date: Date | null | undefined): string {
  if (!date || !isValid(date)) return '';
  return format(date, 'MMMM yyyy', { locale: tr });
}

/**
 * Parses a Turkish date string (dd/MM/yyyy) to Date
 */
export function parseTurkishDate(dateString: string): Date | null {
  if (!dateString) return null;
  try {
    const parsed = parse(dateString, 'dd/MM/yyyy', new Date());
    return isValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Validates if a date is within the application bounds (2007-2025)
 */
export function isDateInBounds(date: Date | null | undefined): boolean {
  if (!date || !isValid(date)) return false;
  return isWithinInterval(date, { start: MIN_DATE, end: MAX_DATE });
}

/**
 * Gets the start and end of a week in Turkish locale (Monday start)
 */
export function getWeekRange(date: Date): { start: Date; end: Date } {
  const start = startOfWeek(date, { weekStartsOn: 1, locale: tr }); // Monday start
  const end = endOfWeek(date, { weekStartsOn: 1, locale: tr });
  return { start, end };
}

/**
 * Gets the start and end of a quarter
 */
export function getQuarterRange(date: Date): { start: Date; end: Date; quarter: number } {
  const start = startOfQuarter(date);
  const end = endOfQuarter(date);
  const quarter = Math.floor(date.getMonth() / 3) + 1;
  return { start, end, quarter };
}

/**
 * Gets Turkish quarter name with month abbreviations (2025 Q3 (Tem-Eyl))
 */
export function getTurkishQuarterName(quarter: number, year: number): string {
  const quarterMonths = {
    1: 'Oca-Mar',
    2: 'Nis-Haz', 
    3: 'Tem-Eyl',
    4: 'Eka-Ara'
  };
  
  return `${year} Q${quarter} (${quarterMonths[quarter as keyof typeof quarterMonths]})`;
}

// Quarter and Week type definitions
export interface Quarter {
  id: string;
  year: number;
  quarter: number;
  name: string;
  start: Date;
  end: Date;
  isCurrent?: boolean;
}

export interface WeekSelection {
  id: string;
  weekNumber: number;
  year: number;
  name: string;
  start: Date;
  end: Date;
  isCurrent?: boolean;
}

/**
 * Gets all quarters for a given year
 */
export function getYearQuarters(year: number): Quarter[] {
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentQuarter = Math.floor(currentDate.getMonth() / 3) + 1;
  
  return [1, 2, 3, 4].map(quarter => {
    const start = new Date(year, (quarter - 1) * 3, 1);
    const end = endOfQuarter(start);
    const isCurrent = year === currentYear && quarter === currentQuarter;
    
    return {
      id: `${year}-Q${quarter}`,
      year,
      quarter,
      name: getTurkishQuarterName(quarter, year),
      start,
      end,
      isCurrent
    };
  });
}

/**
 * Gets all quarters from 2007 to 2025 (75 quarters total)
 */
export function getAllQuarters(): Quarter[] {
  const quarters: Quarter[] = [];
  
  for (let year = 2007; year <= 2025; year++) {
    quarters.push(...getYearQuarters(year));
  }
  
  // Filter out future quarters beyond current date
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentQuarter = Math.floor(currentDate.getMonth() / 3) + 1;
  
  return quarters.filter(q => {
    if (q.year < currentYear) return true;
    if (q.year === currentYear) return q.quarter <= currentQuarter;
    return false;
  }).reverse(); // Most recent first
}

/**
 * Gets the current week range (Monday to Sunday)
 */
export function getThisWeek(): { start: Date; end: Date } {
  const today = new Date();
  return getWeekRange(today);
}

/**
 * Gets the last week range (Monday to Sunday)
 */
export function getLastWeek(): { start: Date; end: Date } {
  const today = new Date();
  const lastWeek = addDays(today, -7);
  return getWeekRange(lastWeek);
}

/**
 * Gets the current month range (1st to last day)
 */
export function getThisMonth(): { start: Date; end: Date } {
  const today = new Date();
  return {
    start: startOfMonth(today),
    end: endOfMonth(today)
  };
}

/**
 * Gets the last month range (1st to last day)
 */
export function getLastMonth(): { start: Date; end: Date } {
  const today = new Date();
  const lastMonth = addDays(startOfMonth(today), -1); // Go to last day of previous month
  return {
    start: startOfMonth(lastMonth),
    end: endOfMonth(lastMonth)
  };
}

/**
 * Gets predefined date ranges for quick selection
 */
export function getQuickDateRanges(): Array<{ 
  key: string; 
  label: string; 
  start: Date; 
  end: Date; 
}> {
  const today = new Date();
  const currentYear = today.getFullYear();
  const thisWeek = getThisWeek();
  const lastWeek = getLastWeek();
  const thisMonth = getThisMonth();
  const lastMonth = getLastMonth();
  
  return [
    {
      key: 'today',
      label: 'Bugün',
      start: today,
      end: today
    },
    {
      key: 'yesterday',
      label: 'Dün',
      start: addDays(today, -1),
      end: addDays(today, -1)
    },
    {
      key: 'thisWeek',
      label: 'Bu Hafta',
      start: thisWeek.start,
      end: thisWeek.end
    },
    {
      key: 'lastWeek',
      label: 'Geçen Hafta',
      start: lastWeek.start,
      end: lastWeek.end
    },
    {
      key: 'last7days',
      label: 'Son 7 Gün',
      start: addDays(today, -6), // Changed from -7 to -6 to make it 7 days including today
      end: today
    },
    {
      key: 'last30days',
      label: 'Son 30 Gün',
      start: addDays(today, -29), // Changed from -30 to -29 to make it 30 days including today
      end: today
    },
    {
      key: 'thisMonth',
      label: 'Bu Ay',
      start: thisMonth.start,
      end: thisMonth.end
    },
    {
      key: 'lastMonth',
      label: 'Geçen Ay',
      start: lastMonth.start,
      end: lastMonth.end
    }
  ];
}

/**
 * Gets available years within bounds
 */
export function getAvailableYears(): number[] {
  const startYear = MIN_DATE.getFullYear();
  const endYear = MAX_DATE.getFullYear();
  const years: number[] = [];
  
  for (let year = startYear; year <= endYear; year++) {
    years.push(year);
  }
  
  return years.reverse(); // Most recent first
}

/**
 * Gets ISO week number for a given date
 */
export function getISOWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

/**
 * Gets week range for ISO week (Monday-Sunday)
 */
export function getISOWeekRange(date: Date): { start: Date; end: Date; weekNumber: number } {
  const weekNumber = getISOWeekNumber(date);
  const start = startOfWeek(date, { weekStartsOn: 1 }); // Monday start
  const end = endOfWeek(date, { weekStartsOn: 1 }); // Sunday end
  
  return { start, end, weekNumber };
}

/**
 * Gets Turkish week name with ISO week number and date range
 */
export function getTurkishWeekName(date: Date): string {
  const { start, end, weekNumber } = getISOWeekRange(date);
  const startDay = start.getDate().toString().padStart(2, '0');
  const endDay = end.getDate().toString().padStart(2, '0');
  const startMonth = TURKISH_MONTH_ABBR[start.getMonth()];
  const endMonth = TURKISH_MONTH_ABBR[end.getMonth()];
  const year = start.getFullYear();
  
  if (start.getMonth() === end.getMonth()) {
    return `${weekNumber}. Hafta (${startDay}-${endDay} ${startMonth} ${year})`;
  } else {
    return `${weekNumber}. Hafta (${startDay} ${startMonth} - ${endDay} ${endMonth} ${year})`;
  }
}

/**
 * Gets last 52 weeks from current week backwards using ISO standard
 */
export function getLast52Weeks(): WeekSelection[] {
  const weeks: WeekSelection[] = [];
  const currentDate = new Date();
  const currentWeekInfo = getISOWeekRange(currentDate);
  
  // Generate 52 weeks backwards from current week
  for (let i = 0; i < 52; i++) {
    const weekDate = addDays(currentDate, -i * 7);
    const { start, end, weekNumber } = getISOWeekRange(weekDate);
    const year = start.getFullYear();
    
    weeks.push({
      id: `${year}-W${weekNumber}`,
      weekNumber,
      year,
      name: getTurkishWeekName(weekDate),
      start,
      end,
      isCurrent: i === 0 // First week is current week
    });
  }
  
  return weeks;
}

/**
 * Gets all weeks of a month (legacy function for backward compatibility)
 */
export function getMonthWeeks(year: number, month: number): Array<{
  weekNumber: number;
  name: string;
  start: Date;
  end: Date;
}> {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const weeks: Array<{ weekNumber: number; name: string; start: Date; end: Date }> = [];
  
  let currentDate = firstDay;
  let weekCounter = 1;
  
  while (isBefore(currentDate, lastDay) || currentDate.getTime() === lastDay.getTime()) {
    const { start, end } = getWeekRange(currentDate);
    
    // Ensure start is not before the first day of month
    const weekStart = isBefore(start, firstDay) ? firstDay : start;
    // Ensure end is not after the last day of month
    const weekEnd = isAfter(end, lastDay) ? lastDay : end;
    
    weeks.push({
      weekNumber: weekCounter,
      name: `${weekCounter}. Hafta`,
      start: weekStart,
      end: weekEnd
    });
    
    currentDate = addDays(end, 1);
    weekCounter++;
    
    // Safety break to prevent infinite loops
    if (weekCounter > 6) break;
  }
  
  return weeks;
}

/**
 * Date range interface for components
 */
export interface DateRange {
  from?: Date | undefined;
  to?: Date | undefined;
}

/**
 * Creates a date range object
 */
export function createDateRange(from: Date | null, to: Date | null): DateRange {
  return { from: from || undefined, to: to || undefined };
}

/**
 * Checks if a date range is valid
 */
export function isValidDateRange(range: DateRange): boolean {
  if (!range.from || !range.to) return false;
  if (!isValid(range.from) || !isValid(range.to)) return false;
  if (!isDateInBounds(range.from) || !isDateInBounds(range.to)) return false;
  return !isAfter(range.from, range.to);
}

/**
 * Formats a date range to Turkish string
 */
export function formatDateRangeTurkish(range: DateRange): string {
  if (!range.from || !range.to) return '';
  if (!isValidDateRange(range)) return '';
  
  const fromStr = formatDateTurkish(range.from);
  const toStr = formatDateTurkish(range.to);
  
  if (fromStr === toStr) {
    return fromStr;
  }
  
  return `${fromStr} - ${toStr}`;
}