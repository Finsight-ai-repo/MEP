import { useState } from 'react'
import {
  Box, Button, Card, CardHeader, Chip, Divider, Dialog, DialogActions,
  DialogContent, DialogTitle, FormControl, InputLabel, MenuItem,
  Select, Stack, TextField,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import { useForm, Controller } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { PageHeader } from '../../shared/components/PageHeader'
import { StatusBadge } from '../../shared/components/StatusBadge'
import { LoadingState } from '../../shared/components/LoadingState'
import {
  useEquipmentMasters, useEquipmentStatuses, useSaveEquipmentStatus,
} from '../../shared/api/hooks'
import { useFilterStore } from '../../shared/stores/filter.store'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import 'ag-grid-community/styles/ag-grid.css'
import 'ag-grid-community/styles/ag-theme-material.css'
import dayjs from 'dayjs'

const schema = z.object({
  statusDate:  z.string().min(1),
  equipmentId: z.string().uuid('Equipment is required'),
  status:      z.enum(['NORMAL', 'FAULT', 'BREAKDOWN', 'MAINTENANCE']),
  remarks:     z.string().optional(),
})
type StatusForm = z.infer<typeof schema>

export function EquipmentPage() {
  const [openDialog, setOpenDialog] = useState(false)
  const { siteId, dateFrom, dateTo } = useFilterStore()
  const { data: masters = [], isLoading: mastersLoading } = useEquipmentMasters(siteId)
  const { data: statuses = [], isLoading: statusLoading } = useEquipmentStatuses(siteId, dateFrom, dateTo)
  const saveStatus = useSaveEquipmentStatus()

  const { register, handleSubmit, control, reset, formState: { errors } } = useForm<StatusForm>({
    resolver: zodResolver(schema),
    defaultValues: { statusDate: dayjs().format('YYYY-MM-DD'), status: 'NORMAL' },
  })

  const onSubmit = async (data: StatusForm) => {
    await saveStatus.mutateAsync(data as Required<typeof data>)
    reset(); setOpenDialog(false)
  }

  const colDefs: ColDef[] = [
    { field: 'status_date',     headerName: 'Date',       width: 110, sort: 'desc' },
    { field: 'site_name',       headerName: 'Site',       width: 100 },
    { field: 'equipment_type',  headerName: 'Type',       width: 120 },
    { field: 'equipment_name',  headerName: 'Equipment',  flex: 1 },
    {
      field: 'status', headerName: 'Status', width: 130,
      cellRenderer: (p: ICellRendererParams) => <StatusBadge status={p.value} />,
    },
    { field: 'remarks', headerName: 'Remarks', flex: 1 },
  ]

  // Equipment health summary
  const latestStatus: Record<string, string> = {}
  for (const s of statuses as { equipment_id: string; status: string }[]) {
    if (!latestStatus[s.equipment_id]) latestStatus[s.equipment_id] = s.status
  }
  const healthCount = Object.values(latestStatus).reduce((acc, s) => {
    acc[s] = (acc[s] ?? 0) + 1; return acc
  }, {} as Record<string, number>)

  return (
    <Box>
      <PageHeader
        title="Equipment Status"
        subtitle="Monitor status of all facility equipment"
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Equipment' }]}
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenDialog(true)}>
            Update Status
          </Button>
        }
      />

      <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap' }}>
        {(['NORMAL','FAULT','BREAKDOWN','MAINTENANCE'] as const).map(s => (
          <Chip key={s} label={`${s}: ${healthCount[s] ?? 0}`}
            color={s === 'NORMAL' ? 'success' : s === 'FAULT' ? 'warning' : s === 'BREAKDOWN' ? 'error' : 'info'}
            variant="outlined"
          />
        ))}
        <Chip label={`Total Equipment: ${masters.length}`} variant="outlined" />
      </Stack>

      <Card>
        <CardHeader
          title="Equipment Status Log"
          slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 } }}
          subheader={`${statuses.length} status records in selected period`}
        />
        <Divider />
        <Box className="ag-theme-material" sx={{ height: 500, '& .ag-root-wrapper': { border: 'none' } }}>
          {statusLoading ? <LoadingState /> : (
            <AgGridReact
              rowData={statuses as unknown as Record<string, unknown>[]}
              columnDefs={colDefs}
              defaultColDef={{ resizable: true, sortable: true, filter: true }}
              pagination paginationPageSize={20} domLayout="normal"
            />
          )}
        </Box>
      </Card>

      <Dialog open={openDialog} onClose={() => { reset(); setOpenDialog(false) }} maxWidth="sm" fullWidth>
        <DialogTitle>Update Equipment Status</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField label="Date" type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }} {...register('statusDate')} />
            <FormControl fullWidth error={!!errors.equipmentId}>
              <InputLabel>Equipment</InputLabel>
              <Controller name="equipmentId" control={control} render={({ field }) => (
                <Select label="Equipment" {...field}>
                  {(mastersLoading ? [] : masters).map((e: { equipment_id: string; equipment_name: string; site_name: string; equipment_type: string }) => (
                    <MenuItem key={e.equipment_id} value={e.equipment_id}>
                      {e.equipment_name} ({e.site_name} — {e.equipment_type})
                    </MenuItem>
                  ))}
                </Select>
              )} />
            </FormControl>
            <FormControl fullWidth error={!!errors.status}>
              <InputLabel>Status</InputLabel>
              <Controller name="status" control={control} render={({ field }) => (
                <Select label="Status" {...field}>
                  {['NORMAL','FAULT','BREAKDOWN','MAINTENANCE'].map(s => (
                    <MenuItem key={s} value={s}>{s}</MenuItem>
                  ))}
                </Select>
              )} />
            </FormControl>
            <TextField label="Remarks" fullWidth multiline rows={2} {...register('remarks')} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { reset(); setOpenDialog(false) }}>Cancel</Button>
          <Button variant="contained" onClick={handleSubmit(onSubmit)} disabled={saveStatus.isPending}>
            {saveStatus.isPending ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
