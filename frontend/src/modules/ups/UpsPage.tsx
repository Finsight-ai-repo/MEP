import { useState } from 'react'
import {
  Box, Button, Card, CardContent, CardHeader, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, Grid, Stack, TextField,
  Typography, MenuItem, Select, FormControl, InputLabel,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import BatteryChargingFullIcon from '@mui/icons-material/BatteryChargingFull'
import { useForm, Controller } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { PageHeader } from '../../shared/components/PageHeader'
import { StatusBadge } from '../../shared/components/StatusBadge'
import { LoadingState } from '../../shared/components/LoadingState'
import { useUpsMasters, useUpsReadings, useSaveUpsReading } from '../../shared/api/hooks'
import { useFilterStore } from '../../shared/stores/filter.store'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef } from 'ag-grid-community'
import 'ag-grid-community/styles/ag-grid.css'
import 'ag-grid-community/styles/ag-theme-material.css'
import dayjs from 'dayjs'

const readingSchema = z.object({
  readingDate: z.string().min(1, 'Date is required'),
  upsId: z.string().uuid('UPS is required'),
  currentLoad: z.coerce.number().min(0, 'Load must be >= 0'),
  remarks: z.string().optional(),
})
type ReadingForm = z.infer<typeof readingSchema>

export function UpsPage() {
  const [openDialog, setOpenDialog] = useState(false)
  const { siteId, dateFrom, dateTo } = useFilterStore()
  const { data: masters = [], isLoading: mastersLoading } = useUpsMasters(siteId)
  const { data: readings = [], isLoading: readingsLoading } = useUpsReadings(siteId, dateFrom, dateTo)
  const saveReading = useSaveUpsReading()

  const { register, handleSubmit, control, reset, formState: { errors } } = useForm<ReadingForm>({
    resolver: zodResolver(readingSchema),
    defaultValues: { readingDate: dayjs().format('YYYY-MM-DD') },
  })

  const onSubmit = async (data: ReadingForm) => {
    await saveReading.mutateAsync(data as Parameters<typeof saveReading.mutateAsync>[0])
    reset()
    setOpenDialog(false)
  }

  const colDefs: ColDef[] = [
    { field: 'readingDate', headerName: 'Date', width: 120, sort: 'desc' },
    { field: 'upsName',     headerName: 'UPS Name', flex: 1, minWidth: 160 },
    { field: 'capacity',    headerName: 'Capacity', width: 110, valueFormatter: p => `${p.value} KVA` },
    { field: 'currentLoad', headerName: 'Current Load', width: 130, valueFormatter: p => `${p.value} kW` },
    { field: 'loadPercentage', headerName: 'Load %', width: 100, valueFormatter: p => `${p.value?.toFixed(1)}%` },
    {
      field: 'loadStatus', headerName: 'Status', width: 100,
      cellRenderer: (p: { value: string }) => <StatusBadge status={p.value} />,
    },
    { field: 'remarks', headerName: 'Remarks', flex: 1 },
  ]

  return (
    <Box>
      <PageHeader
        title="UPS Monitoring"
        subtitle="Daily UPS load readings and percentage tracking"
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'UPS' }]}
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenDialog(true)}>
            Add Reading
          </Button>
        }
      />

      {/* UPS Status Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {mastersLoading ? (
          <Grid size={12}><LoadingState /></Grid>
        ) : (
          masters.slice(0, 8).map((ups) => {
            const latestReading = readings.find(r => r.upsId === ups.upsId)
            const pct = latestReading?.loadPercentage ?? 0
            const statusColor = pct > 80 ? '#ff6b6b' : pct > 60 ? '#ff9f40' : '#29b6a6'
            return (
              <Grid key={ups.upsId} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                <Card>
                  <CardHeader
                    avatar={<BatteryChargingFullIcon sx={{ color: statusColor }} />}
                    title={<Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{ups.upsName}</Typography>}
                    subheader={<Typography variant="caption" color="text.secondary">{ups.siteName} • {ups.capacity} {ups.unit}</Typography>}
                  />
                  <Divider />
                  <CardContent>
                    <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography variant="h4" sx={{ fontWeight: 800, color: statusColor }}>
                          {pct.toFixed(1)}%
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {latestReading ? `${latestReading.currentLoad} kW / ${ups.capacity} KVA` : 'No reading'}
                        </Typography>
                      </Box>
                      <Box sx={{ width: 60, height: 60, position: 'relative' }}>
                        <Box
                          sx={{
                            width: 60, height: 60, borderRadius: '50%',
                            background: `conic-gradient(${statusColor} ${pct * 3.6}deg, ${statusColor}22 0deg)`,
                            display: 'grid', placeItems: 'center',
                          }}
                        >
                          <Box sx={{ width: 44, height: 44, borderRadius: '50%', bgcolor: 'background.paper', display: 'grid', placeItems: 'center' }}>
                            <StatusBadge status={latestReading?.loadStatus ?? 'GREEN'} size="small" />
                          </Box>
                        </Box>
                      </Box>
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
            )
          })
        )}
      </Grid>

      {/* Readings Grid */}
      <Card>
        <CardHeader
          title="UPS Readings"
          slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 } }}
          subheader={`${readings.length} readings in selected period`}
        />
        <Divider />
        <Box
          className="ag-theme-material"
          sx={{ height: 420, '& .ag-root-wrapper': { border: 'none' } }}
        >
          {readingsLoading ? (
            <LoadingState />
          ) : (
            <AgGridReact
              rowData={readings}
              columnDefs={colDefs}
              defaultColDef={{ resizable: true, sortable: true, filter: true }}
              pagination paginationPageSize={15}
              domLayout="normal"
            />
          )}
        </Box>
      </Card>

      {/* Add Reading Dialog */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add UPS Reading</DialogTitle>
        <DialogContent>
          <Box component="form" sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              label="Reading Date" type="date" fullWidth
              error={!!errors.readingDate} helperText={errors.readingDate?.message}
              slotProps={{ inputLabel: { shrink: true } }}
              {...register('readingDate')}
            />
            <FormControl fullWidth error={!!errors.upsId}>
              <InputLabel>UPS Unit</InputLabel>
              <Controller
                name="upsId"
                control={control}
                render={({ field }) => (
                  <Select label="UPS Unit" {...field}>
                    {masters.map(u => (
                      <MenuItem key={u.upsId} value={u.upsId}>
                        {u.upsName} ({u.siteName} — {u.capacity} {u.unit})
                      </MenuItem>
                    ))}
                  </Select>
                )}
              />
            </FormControl>
            <TextField
              label="Current Load (kW)" type="number" fullWidth
              error={!!errors.currentLoad} helperText={errors.currentLoad?.message}
              {...register('currentLoad')}
            />
            <TextField label="Remarks" fullWidth multiline rows={2} {...register('remarks')} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { reset(); setOpenDialog(false) }}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSubmit(onSubmit)}
            disabled={saveReading.isPending}
          >
            {saveReading.isPending ? 'Saving...' : 'Save Reading'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
