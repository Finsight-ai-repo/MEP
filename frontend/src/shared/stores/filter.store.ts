import { create } from 'zustand'
import dayjs from 'dayjs'

export type QuickFilter =
  | 'TODAY' | 'YESTERDAY' | 'CURRENT_WEEK' | 'LAST_WEEK'
  | 'CURRENT_MONTH' | 'LAST_MONTH' | 'CURRENT_QUARTER'
  | 'CURRENT_YEAR' | 'CUSTOM'

export interface GlobalFilter {
  siteId: string | undefined   // undefined = all sites
  dateFrom: string
  dateTo: string
  quickFilter: QuickFilter
}

interface FilterState extends GlobalFilter {
  setSiteId: (siteId: string | undefined) => void
  setDateRange: (from: string, to: string) => void
  applyQuickFilter: (qf: QuickFilter) => void
}

function getQuickFilterDates(qf: QuickFilter): { from: string; to: string } {
  const today = dayjs()
  switch (qf) {
    case 'TODAY':
      return { from: today.format('YYYY-MM-DD'), to: today.format('YYYY-MM-DD') }
    case 'YESTERDAY': {
      const y = today.subtract(1, 'day')
      return { from: y.format('YYYY-MM-DD'), to: y.format('YYYY-MM-DD') }
    }
    case 'CURRENT_WEEK':
      return { from: today.startOf('week').format('YYYY-MM-DD'), to: today.endOf('week').format('YYYY-MM-DD') }
    case 'LAST_WEEK': {
      const lw = today.subtract(1, 'week')
      return { from: lw.startOf('week').format('YYYY-MM-DD'), to: lw.endOf('week').format('YYYY-MM-DD') }
    }
    case 'CURRENT_MONTH':
      return { from: today.startOf('month').format('YYYY-MM-DD'), to: today.endOf('month').format('YYYY-MM-DD') }
    case 'LAST_MONTH': {
      const lm = today.subtract(1, 'month')
      return { from: lm.startOf('month').format('YYYY-MM-DD'), to: lm.endOf('month').format('YYYY-MM-DD') }
    }
    case 'CURRENT_QUARTER': {
      const q = Math.floor(today.month() / 3)
      const qStart = today.month(q * 3).startOf('month')
      const qEnd = qStart.add(2, 'month').endOf('month')
      return { from: qStart.format('YYYY-MM-DD'), to: qEnd.format('YYYY-MM-DD') }
    }
    case 'CURRENT_YEAR':
      return { from: today.startOf('year').format('YYYY-MM-DD'), to: today.endOf('year').format('YYYY-MM-DD') }
    default:
      return { from: today.startOf('month').format('YYYY-MM-DD'), to: today.format('YYYY-MM-DD') }
  }
}

export const useFilterStore = create<FilterState>((set) => {
  const initial = getQuickFilterDates('CURRENT_MONTH')
  return {
    siteId: undefined,
    dateFrom: initial.from,
    dateTo: initial.to,
    quickFilter: 'CURRENT_MONTH',

    setSiteId: (siteId) => set({ siteId }),

    setDateRange: (from, to) => set({ dateFrom: from, dateTo: to, quickFilter: 'CUSTOM' }),

    applyQuickFilter: (qf) => {
      const dates = getQuickFilterDates(qf)
      set({ dateFrom: dates.from, dateTo: dates.to, quickFilter: qf })
    },
  }
})
