import {
  Box, Button, ButtonGroup, Chip, FormControl,
  InputLabel, MenuItem, Select, Stack, TextField, Tooltip, Typography,
} from '@mui/material'
import FilterListIcon from '@mui/icons-material/FilterList'
import LocationOnIcon from '@mui/icons-material/LocationOn'
import { useFilterStore, type QuickFilter } from '../stores/filter.store'
import { useSites } from '../api/hooks'
import dayjs from 'dayjs'

const QUICK_FILTERS: { label: string; value: QuickFilter }[] = [
  { label: 'Today',        value: 'TODAY' },
  { label: 'Yesterday',    value: 'YESTERDAY' },
  { label: 'This Week',    value: 'CURRENT_WEEK' },
  { label: 'Last Week',    value: 'LAST_WEEK' },
  { label: 'This Month',   value: 'CURRENT_MONTH' },
  { label: 'Last Month',   value: 'LAST_MONTH' },
  { label: 'This Quarter', value: 'CURRENT_QUARTER' },
  { label: 'This Year',    value: 'CURRENT_YEAR' },
]

export function GlobalFilterBar() {
  const { siteId, dateFrom, dateTo, quickFilter, setSiteId, setDateRange, applyQuickFilter } = useFilterStore()
  const { data: sites = [] } = useSites(true)

  const activeSite = sites.find(s => s.siteId === siteId)

  return (
    <Box
      sx={{
        px: { xs: 2, md: 3 },
        py: 1.25,
        mx: { xs: 1, md: 2.5 }, mt: 1.5, border: 1,
        borderColor: 'divider', borderRadius: 3,
        bgcolor: 'background.paper', boxShadow: '0 8px 24px rgba(31,65,105,.07)',
        display: 'flex',
        flexWrap: 'wrap',
        gap: 1.5,
        alignItems: 'center',
      }}
    >
      {/* ── Site Selector — most prominent control ───────────────────── */}
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <LocationOnIcon fontSize="small" color={siteId ? 'primary' : 'warning'} />
        <Typography variant="caption" color="text.secondary"
          sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, whiteSpace: 'nowrap' }}>
          Site
        </Typography>
      </Stack>

      <FormControl
        size="small"
        sx={{
          minWidth: 170,
          '& .MuiOutlinedInput-root': {
            fontWeight: siteId ? 700 : 400,
            // highlight the border when no site is selected to draw attention
            '& fieldset': {
              borderColor: siteId ? undefined : 'warning.main',
              borderWidth: siteId ? 1 : 2,
            },
          },
        }}
      >
        <InputLabel>Select Site</InputLabel>
        <Select
          label="Select Site"
          value={siteId ?? ''}
          onChange={(e) => setSiteId(e.target.value || undefined)}
        >
          <MenuItem value="">
            <em>All Sites</em>
          </MenuItem>
          {sites.map((s) => (
            <MenuItem key={s.siteId} value={s.siteId}>
              <strong>{s.siteCode}</strong>
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      {/* Divider */}
      <Box sx={{ width: 1, height: 28, bgcolor: 'divider' }} />

      {/* ── Date Filters ─────────────────────────────────────────────── */}
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <FilterListIcon fontSize="small" color="primary" />
        <Typography variant="caption" color="text.secondary"
          sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, whiteSpace: 'nowrap' }}>
          Date
        </Typography>
      </Stack>

      <TextField
        size="small" type="date" label="From"
        value={dateFrom}
        onChange={(e) => setDateRange(e.target.value, dateTo)}
        slotProps={{ inputLabel: { shrink: true } }}
        sx={{ width: 148 }}
      />
      <TextField
        size="small" type="date" label="To"
        value={dateTo}
        onChange={(e) => setDateRange(dateFrom, e.target.value)}
        slotProps={{ inputLabel: { shrink: true } }}
        sx={{ width: 148 }}
      />

      {/* ── Quick Filter buttons ──────────────────────────────────────── */}
      <ButtonGroup size="small" variant="outlined" sx={{ bgcolor: 'background.default', p: 0.4, gap: 0.25, '& .MuiButtonGroup-grouped': { border: 0, borderRadius: '8px !important' } }}>
        {QUICK_FILTERS.map((qf) => (
          <Button
            key={qf.value}
            variant={quickFilter === qf.value ? 'contained' : 'outlined'}
            onClick={() => applyQuickFilter(qf.value)}
            sx={{ fontSize: '0.7rem', px: 1, whiteSpace: 'nowrap' }}
          >
            {qf.label}
          </Button>
        ))}
      </ButtonGroup>

      {/* ── Active filter summary chips ───────────────────────────────── */}
      <Box sx={{ ml: 'auto', display: 'flex', gap: 0.75, flexWrap: 'wrap', alignItems: 'center' }}>
        {activeSite ? (
          <Tooltip title="Click to clear site filter">
            <Chip
              size="small"
              icon={<LocationOnIcon />}
              label={activeSite.siteCode}
              onDelete={() => setSiteId(undefined)}
              color="primary"
              sx={{ fontWeight: 700 }}
            />
          </Tooltip>
        ) : (
          <Chip
            size="small"
            label="No site selected"
            color="warning"
            variant="outlined"
            sx={{ fontWeight: 600 }}
          />
        )}
        <Chip
          size="small"
          label={`${dayjs(dateFrom).format('DD MMM')} – ${dayjs(dateTo).format('DD MMM YYYY')}`}
          variant="outlined"
          sx={{ fontSize: '0.7rem' }}
        />
      </Box>
    </Box>
  )
}
