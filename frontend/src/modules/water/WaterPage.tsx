import { useState } from 'react'
import {
  Box, Button, Card, CardHeader, Divider, Dialog, DialogActions,
  DialogContent, DialogTitle, FormControl, InputLabel, MenuItem, Select, Stack, TextField,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import { useForm, Controller } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { PageHeader } from '../../shared/components/PageHeader'
import { LoadingState } from '../../shared/components/LoadingState'
import { useWaterReadings, useSaveWaterReading, useSites } from '../../shared/api/hooks'
import { useFilterStore } from '../../shared/stores/filter.store'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef } from 'ag-grid-community'
import 'ag-grid-community/styles/ag-grid.css'
import 'ag-grid-community/styles/ag-theme-material.css'
import dayjs from 'dayjs'

const schema = z.object({
  readingDate:             z.string().min(1),
  siteId:                  z.string().uuid('Site is required'),
  hmwsReceived:            z.coerce.number().min(0).optional(),
  tankerWaterReceived:     z.coerce.number().min(0).optional(),
  waterConsumption:        z.coerce.number().min(0).optional(),
  coolingTowerConsumption: z.coerce.number().min(0).optional(),
  stpWaterGeneration:      z.coerce.number().min(0).optional(),
  roConsumption:           z.coerce.number().min(0).optional(),
  foodWastage:             z.coerce.number().min(0).optional(),
  remarks:                 z.string().optional(),
})
type WaterForm = z.infer<typeof schema>

export function WaterPage() {
  const [openDialog, setOpenDialog] = useState(false)
  const { siteId, dateFrom, dateTo } = useFilterStore()
  const { data: readings = [], isLoading } = useWaterReadings(siteId, dateFrom, dateTo)
  const { data: sites = [] }               = useSites(true)
  const saveReading                        = useSaveWaterReading()

  const { register, handleSubmit, control, reset, formState: { errors } } = useForm<WaterForm>({
    resolver: zodResolver(schema),
    defaultValues: { readingDate: dayjs().format('YYYY-MM-DD') },
  })

  const onSubmit = async (data: WaterForm) => {
    await saveReading.mutateAsync(data as Parameters<typeof saveReading.mutateAsync>[0])
    reset(); setOpenDialog(false)
  }

  const colDefs: ColDef[] = [
    { field: 'readingDate',             headerName: 'Date',          width: 110, sort: 'desc' },
    { field: 'siteName',                headerName: 'Site',          width: 100 },
    { field: 'hmwsReceived',            headerName: 'HMWS',          width: 100, valueFormatter: p => p.value !== null ? `${p.value} kL` : '—' },
    { field: 'tankerWaterReceived',     headerName: 'Tanker',        width: 100, valueFormatter: p => p.value !== null ? `${p.value} kL` : '—' },
    { field: 'waterConsumption',        headerName: 'Consumption',   width: 120, valueFormatter: p => p.value !== null ? `${p.value} kL` : '—' },
    { field: 'coolingTowerConsumption', headerName: 'Cooling Tower', width: 130, valueFormatter: p => p.value !== null ? `${p.value} kL` : '—' },
    { field: 'stpWaterGeneration',      headerName: 'STP',           width: 90,  valueFormatter: p => p.value !== null ? `${p.value} kL` : '—' },
    { field: 'roConsumption',           headerName: 'RO',            width: 90,  valueFormatter: p => p.value !== null ? `${p.value} kL` : '—' },
    { field: 'foodWastage',             headerName: 'Food Waste',    width: 110, valueFormatter: p => p.value !== null ? `${p.value} kL` : '—' },
    { field: 'remarks',                 headerName: 'Remarks',       flex: 1 },
  ]

  return (
    <Box>
      <PageHeader
        title="Water Consumption"
        subtitle="Track daily water usage across all sources"
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Water' }]}
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenDialog(true)}>
            Add Entry
          </Button>
        }
      />
      <Card>
        <CardHeader
          title="Water Records"
          slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 } }}
          subheader={`${readings.length} records in selected period`}
        />
        <Divider />
        <Box className="ag-theme-material" sx={{ height: 500, '& .ag-root-wrapper': { border: 'none' } }}>
          {isLoading ? <LoadingState /> : (
            <AgGridReact rowData={readings} columnDefs={colDefs}
              defaultColDef={{ resizable: true, sortable: true, filter: true }}
              pagination paginationPageSize={20} domLayout="normal" />
          )}
        </Box>
      </Card>

      <Dialog open={openDialog} onClose={() => { reset(); setOpenDialog(false) }} maxWidth="md" fullWidth>
        <DialogTitle>Add Water Consumption Entry</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <Stack direction="row" spacing={2}>
              <TextField label="Date" type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }} {...register('readingDate')} />
              <FormControl fullWidth error={!!errors.siteId}>
                <InputLabel>Site</InputLabel>
                <Controller name="siteId" control={control} render={({ field }) => (
                  <Select label="Site" {...field}>
                    {sites.map(s => <MenuItem key={s.siteId} value={s.siteId}>{s.siteCode}</MenuItem>)}
                  </Select>
                )} />
              </FormControl>
            </Stack>
            <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap' }}>
              {[
                ['hmwsReceived', 'HMWS Received (kL)'],
                ['tankerWaterReceived', 'Tanker Water (kL)'],
                ['waterConsumption', 'Water Consumption (kL)'],
                ['coolingTowerConsumption', 'Cooling Tower (kL)'],
                ['stpWaterGeneration', 'STP Generation (kL)'],
                ['roConsumption', 'RO Consumption (kL)'],
                ['foodWastage', 'Food Wastage (kL)'],
              ].map(([field, label]) => (
                <TextField key={field} label={label} type="number" sx={{ width: 'calc(50% - 8px)' }}
                  {...register(field as keyof WaterForm)} />
              ))}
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
