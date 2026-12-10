import { useState } from 'react'
import {
  Box, Button, Card, CardHeader, Divider, Dialog, DialogActions,
  DialogContent, DialogTitle, FormControl, InputLabel, MenuItem,
  Select, Stack, TextField,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import { useForm, Controller } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { PageHeader } from '../../shared/components/PageHeader'
import { LoadingState } from '../../shared/components/LoadingState'
import { usePowerMasters, usePowerReadings, useSavePowerReading } from '../../shared/api/hooks'
import { useFilterStore } from '../../shared/stores/filter.store'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef } from 'ag-grid-community'
import 'ag-grid-community/styles/ag-grid.css'
import 'ag-grid-community/styles/ag-theme-material.css'
import dayjs from 'dayjs'

const readingSchema = z.object({
  readingDate:    z.string().min(1),
  meterId:        z.string().uuid('Meter is required'),
  openingReading: z.coerce.number().min(0),
  closingReading: z.coerce.number().min(0),
  multiplier:     z.coerce.number().positive().default(1),
  remarks:        z.string().optional(),
}).refine(d => d.closingReading >= d.openingReading, {
  message: 'Closing must be >= opening', path: ['closingReading'],
})
type ReadingForm = z.infer<typeof readingSchema>

export function PowerPage() {
  const [openDialog, setOpenDialog] = useState(false)
  const { siteId, dateFrom, dateTo } = useFilterStore()
  const { data: masters = [], isLoading: mastersLoading } = usePowerMasters(siteId)
  const { data: readings = [], isLoading: readingsLoading } = usePowerReadings(siteId, dateFrom, dateTo)
  const saveReading = useSavePowerReading()

  const { register, handleSubmit, control, reset, formState: { errors } } = useForm<ReadingForm>({
    resolver: zodResolver(readingSchema),
    defaultValues: { readingDate: dayjs().format('YYYY-MM-DD'), multiplier: 1 },
  })

  const onSubmit = async (data: ReadingForm) => {
    await saveReading.mutateAsync(data as Parameters<typeof saveReading.mutateAsync>[0])
    reset(); setOpenDialog(false)
  }

  const colDefs: ColDef[] = [
    { field: 'readingDate',    headerName: 'Date',          width: 110, sort: 'desc' },
    { field: 'meterName',      headerName: 'Meter',         flex: 1, minWidth: 160 },
    { field: 'meterType',      headerName: 'Type',          width: 110 },
    { field: 'openingReading', headerName: 'Opening',       width: 110 },
    { field: 'closingReading', headerName: 'Closing',       width: 110 },
    { field: 'multiplier',     headerName: 'Multiplier',    width: 100 },
    { field: 'consumption',    headerName: 'Consumption',   width: 130, valueFormatter: p => `${p.value?.toFixed(1)} kWh` },
    { field: 'remarks',        headerName: 'Remarks',       flex: 1 },
  ]

  return (
    <Box>
      <PageHeader
        title="Power Readings"
        subtitle="Track energy consumption across all power meters"
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Power' }]}
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenDialog(true)}>
            Add Reading
          </Button>
        }
      />

      <Card>
        <CardHeader
          title="Power Meter Readings"
          slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 } }}
          subheader={`${readings.length} readings in selected period`}
        />
        <Divider />
        <Box className="ag-theme-material" sx={{ height: 500, '& .ag-root-wrapper': { border: 'none' } }}>
          {readingsLoading ? <LoadingState /> : (
            <AgGridReact
              rowData={readings} columnDefs={colDefs}
              defaultColDef={{ resizable: true, sortable: true, filter: true }}
              pagination paginationPageSize={20} domLayout="normal"
            />
          )}
        </Box>
      </Card>

      <Dialog open={openDialog} onClose={() => { reset(); setOpenDialog(false) }} maxWidth="sm" fullWidth>
        <DialogTitle>Add Power Reading</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField               label="Reading Date" type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }}
              {...register('readingDate')} />
            <FormControl fullWidth error={!!errors.meterId}>
              <InputLabel>Meter</InputLabel>
              <Controller name="meterId" control={control} render={({ field }) => (
                <Select label="Meter" {...field}>
                  {(mastersLoading ? [] : masters).map(m => (
                    <MenuItem key={m.meterId} value={m.meterId}>
                      {m.meterName} ({m.siteName} — {m.meterType})
                    </MenuItem>
                  ))}
                </Select>
              )} />
            </FormControl>
            <Stack direction="row" spacing={2}>
              <TextField label="Opening Reading" type="number" fullWidth
                error={!!errors.openingReading} helperText={errors.openingReading?.message}
                {...register('openingReading')} />
              <TextField label="Closing Reading" type="number" fullWidth
                error={!!errors.closingReading} helperText={errors.closingReading?.message}
                {...register('closingReading')} />
              <TextField label="Multiplier" type="number" fullWidth
                {...register('multiplier')} />
            </Stack>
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
