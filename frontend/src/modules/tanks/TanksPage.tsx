import { useState } from 'react'
import {
  Box, Button, Card, CardContent, CardHeader, Divider, Dialog, DialogActions,
  DialogContent, DialogTitle, FormControl, InputLabel, MenuItem, Select,
  Stack, TextField, Typography, Grid,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import WaterDropIcon from '@mui/icons-material/WaterDrop'
import { useForm, Controller } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { PageHeader } from '../../shared/components/PageHeader'
import { StatusBadge } from '../../shared/components/StatusBadge'
import { LoadingState } from '../../shared/components/LoadingState'
import { useTankMasters, useTankReadings, useSaveTankReading } from '../../shared/api/hooks'
import { useFilterStore } from '../../shared/stores/filter.store'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef } from 'ag-grid-community'
import 'ag-grid-community/styles/ag-grid.css'
import 'ag-grid-community/styles/ag-theme-material.css'
import dayjs from 'dayjs'

const schema = z.object({
  readingDate:  z.string().min(1),
  tankId:       z.string().uuid('Tank is required'),
  currentLevel: z.coerce.number().min(0),
  remarks:      z.string().optional(),
})
type TankForm = z.infer<typeof schema>

export function TanksPage() {
  const [openDialog, setOpenDialog] = useState(false)
  const { siteId, dateFrom, dateTo } = useFilterStore()
  const { data: masters = [], isLoading: mastersLoading } = useTankMasters(siteId)
  const { data: readings = [], isLoading: readingsLoading } = useTankReadings(siteId, dateFrom, dateTo)
  const saveReading = useSaveTankReading()

  const { register, handleSubmit, control, reset, formState: { errors } } = useForm<TankForm>({
    resolver: zodResolver(schema),
    defaultValues: { readingDate: dayjs().format('YYYY-MM-DD') },
  })

  const onSubmit = async (data: TankForm) => {
    await saveReading.mutateAsync(data as Parameters<typeof saveReading.mutateAsync>[0])
    reset(); setOpenDialog(false)
  }

  const colDefs: ColDef[] = [
    { field: 'readingDate',    headerName: 'Date',       width: 110, sort: 'desc' },
    { field: 'tankName',       headerName: 'Tank',       flex: 1 },
    { field: 'capacity',       headerName: 'Capacity',   width: 110, valueFormatter: p => `${p.value} kL` },
    { field: 'currentLevel',   headerName: 'Level',      width: 110, valueFormatter: p => `${p.value} kL` },
    { field: 'fillPercentage', headerName: 'Fill %',     width: 100, valueFormatter: p => `${p.value?.toFixed(1)}%` },
    { field: 'tankStatus',     headerName: 'Status',     width: 110, cellRenderer: (p: { value: string }) => <StatusBadge status={p.value} /> },
    { field: 'remarks',        headerName: 'Remarks',    flex: 1 },
  ]

  // Latest reading per tank
  const latestByTank: Record<string, typeof readings[0]> = {}
  for (const r of readings) {
    if (!latestByTank[r.tankId] || r.readingDate > latestByTank[r.tankId].readingDate) {
      latestByTank[r.tankId] = r
    }
  }

  return (
    <Box>
      <PageHeader
        title="Water Tanks"
        subtitle="Monitor tank levels across all sites"
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Tanks' }]}
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenDialog(true)}>
            Add Reading
          </Button>
        }
      />

      {/* Tank Status Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {mastersLoading ? <Grid size={12}><LoadingState /></Grid> : (
          masters.map(tank => {
            const latest = latestByTank[tank.tankId]
            const pct = latest?.fillPercentage ?? 0
            const color = pct < 15 ? '#ff6b6b' : pct < 30 ? '#ff9f40' : '#29b6a6'
            return (
              <Grid key={tank.tankId} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                <Card>
                  <CardHeader
                    avatar={<WaterDropIcon sx={{ color }} />}
                    title={<Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{tank.tankName}</Typography>}
                    subheader={<Typography variant="caption" color="text.secondary">{tank.siteName} • {tank.capacity} {tank.unit}</Typography>}
                  />
                  <Divider />
                  <CardContent>
                    <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Typography variant="h4" sx={{ fontWeight: 800, color }}>
                        {pct.toFixed(1)}%
                      </Typography>
                      <StatusBadge status={latest?.tankStatus ?? 'NORMAL'} />
                    </Stack>
                    <Box sx={{ height: 10, bgcolor: 'action.hover', borderRadius: 5, overflow: 'hidden' }}>
                      <Box sx={{ width: `${Math.min(pct, 100)}%`, height: '100%', bgcolor: color, borderRadius: 5, transition: 'width 0.5s' }} />
                    </Box>
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                      {latest ? `${latest.currentLevel} / ${tank.capacity} kL — ${latest.readingDate}` : 'No reading'}
                    </Typography>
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
          title="Tank Readings"
          slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 } }}
          subheader={`${readings.length} readings in selected period`}
        />
        <Divider />
        <Box className="ag-theme-material" sx={{ height: 420, '& .ag-root-wrapper': { border: 'none' } }}>
          {readingsLoading ? <LoadingState /> : (
            <AgGridReact rowData={readings} columnDefs={colDefs}
              defaultColDef={{ resizable: true, sortable: true, filter: true }}
              pagination paginationPageSize={20} domLayout="normal" />
          )}
        </Box>
      </Card>

      <Dialog open={openDialog} onClose={() => { reset(); setOpenDialog(false) }} maxWidth="sm" fullWidth>
        <DialogTitle>Add Tank Reading</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField               label="Reading Date" type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }}
              {...register('readingDate')} />
            <FormControl fullWidth error={!!errors.tankId}>
              <InputLabel>Tank</InputLabel>
              <Controller name="tankId" control={control} render={({ field }) => (
                <Select label="Tank" {...field}>
                  {masters.map(t => (
                    <MenuItem key={t.tankId} value={t.tankId}>
                      {t.tankName} ({t.siteName} — {t.capacity} {t.unit})
                    </MenuItem>
                  ))}
                </Select>
              )} />
            </FormControl>
            <TextField label="Current Level (kL)" type="number" fullWidth
              error={!!errors.currentLevel} helperText={errors.currentLevel?.message}
              {...register('currentLevel')} />
            <TextField label="Remarks" fullWidth multiline rows={2} {...register('remarks')} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { reset(); setOpenDialog(false) }}>Cancel</Button>
          <Button variant="contained" onClick={handleSubmit(onSubmit)} disabled={saveReading.isPending}>
            {saveReading.isPending ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
