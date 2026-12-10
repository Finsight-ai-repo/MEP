import { useState } from 'react'
import {
  Box, Button, Card, CardHeader, Chip, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, FormControl, InputLabel,
  MenuItem, Select, Stack, TextField,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import { useForm, Controller } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { PageHeader } from '../../shared/components/PageHeader'
import { StatusBadge } from '../../shared/components/StatusBadge'
import { LoadingState } from '../../shared/components/LoadingState'
import { useIncidents, useCreateIncident, useUpdateIncident, useSites } from '../../shared/api/hooks'
import { useFilterStore } from '../../shared/stores/filter.store'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import 'ag-grid-community/styles/ag-grid.css'
import 'ag-grid-community/styles/ag-theme-material.css'
import dayjs from 'dayjs'
import type { Incident } from '../../shared/types/api.types'

const incidentSchema = z.object({
  incidentDate:     z.string().min(1),
  siteId:           z.string().uuid('Site is required'),
  location:         z.string().optional(),
  criticality:      z.enum(['LOW','MEDIUM','HIGH','CRITICAL']).default('LOW'),
  startTime:        z.string().optional(),
  endTime:          z.string().optional(),
  rootCause:        z.string().optional(),
  impact:           z.string().optional(),
  correctiveAction: z.string().optional(),
  status:           z.enum(['OPEN','IN_PROGRESS','CLOSED']).default('OPEN'),
  remarks:          z.string().optional(),
})
type IncidentForm = z.infer<typeof incidentSchema>

const CRITICALITY_COLOR: Record<string, 'default' | 'info' | 'warning' | 'error'> = {
  LOW: 'default', MEDIUM: 'info', HIGH: 'warning', CRITICAL: 'error',
}

export function IncidentsPage() {
  const [openDialog, setOpenDialog]  = useState(false)
  const [editItem, setEditItem]      = useState<Incident | null>(null)
  const { siteId, dateFrom, dateTo } = useFilterStore()

  const { data: incidentsData, isLoading } = useIncidents({ siteId, dateFrom, dateTo, page: 1, limit: 500 })
  const { data: sites = [] }               = useSites(true)
  const createIncident                     = useCreateIncident()
  const updateIncident                     = useUpdateIncident()

  const { register, handleSubmit, control, reset, setValue, formState: { errors } } = useForm<IncidentForm>({
    resolver: zodResolver(incidentSchema),
    defaultValues: { incidentDate: dayjs().format('YYYY-MM-DD'), criticality: 'LOW', status: 'OPEN' },
  })

  const onSubmit = async (data: IncidentForm) => {
    if (editItem) {
      await updateIncident.mutateAsync({ incident_id: editItem.incident_id, ...data as unknown as Partial<import('../../shared/types/api.types').Incident> })
    } else {
      await createIncident.mutateAsync(data as unknown as Parameters<typeof createIncident.mutateAsync>[0])
    }
    reset(); setOpenDialog(false); setEditItem(null)
  }

  const openEdit = (item: Incident) => {
    setEditItem(item)
    setValue('incidentDate', item.incident_date)
    setValue('siteId', item.site_id)
    setValue('location', item.location ?? '')
    setValue('criticality', item.criticality)
    setValue('status', item.status)
    setValue('rootCause', item.root_cause ?? '')
    setValue('impact', item.impact ?? '')
    setValue('correctiveAction', item.corrective_action ?? '')
    setValue('remarks', item.remarks ?? '')
    setOpenDialog(true)
  }

  const incidents = incidentsData?.data ?? []

  const colDefs: ColDef[] = [
    { field: 'incident_no',   headerName: 'No.',          width: 110 },
    { field: 'incident_date', headerName: 'Date',         width: 110, sort: 'desc' },
    { field: 'site_name',     headerName: 'Site',         width: 110 },
    { field: 'location',      headerName: 'Location',     width: 140 },
    { field: 'equipment_name',headerName: 'Equipment',    width: 160 },
    {
      field: 'criticality', headerName: 'Criticality', width: 120,
      cellRenderer: (p: ICellRendererParams) => (
        <Chip size="small" label={p.value} color={CRITICALITY_COLOR[p.value] ?? 'default'} />
      ),
    },
    { field: 'duration_minutes', headerName: 'Duration (min)', width: 130 },
    {
      field: 'status', headerName: 'Status', width: 130,
      cellRenderer: (p: ICellRendererParams) => <StatusBadge status={p.value} />,
    },
    {
      headerName: 'Actions', width: 90, sortable: false, filter: false,
      cellRenderer: (p: ICellRendererParams<Incident>) => (
        <Button size="small" onClick={() => openEdit(p.data!)}>Edit</Button>
      ),
    },
  ]

  const criticalityCount = incidents.reduce((acc, i) => {
    acc[i.criticality] = (acc[i.criticality] ?? 0) + 1
    return acc
  }, {} as Record<string, number>)

  return (
    <Box>
      <PageHeader
        title="Incidents"
        subtitle="Track operational incidents, root causes, and corrective actions"
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Incidents' }]}
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => { reset(); setEditItem(null); setOpenDialog(true) }}>
            Log Incident
          </Button>
        }
      />

      <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap' }}>
        {(['CRITICAL','HIGH','MEDIUM','LOW'] as const).map(c => (
          <Chip key={c} label={`${c}: ${criticalityCount[c] ?? 0}`}
            color={CRITICALITY_COLOR[c]} variant="outlined" />
        ))}
      </Stack>

      <Card>
        <CardHeader
          title="Incident Log"
          slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 } }}
          subheader={`${incidents.length} incidents in selected period`}
        />
        <Divider />
        <Box className="ag-theme-material" sx={{ height: 500, '& .ag-root-wrapper': { border: 'none' } }}>
          {isLoading ? <LoadingState /> : (
            <AgGridReact
              rowData={incidents}
              columnDefs={colDefs}
              defaultColDef={{ resizable: true, sortable: true, filter: true }}
              pagination paginationPageSize={20}
              domLayout="normal"
            />
          )}
        </Box>
      </Card>

      <Dialog open={openDialog} onClose={() => { reset(); setEditItem(null); setOpenDialog(false) }} maxWidth="md" fullWidth>
        <DialogTitle>{editItem ? `Edit Incident ${editItem.incident_no}` : 'Log New Incident'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <Stack direction="row" spacing={2}>
              <TextField label="Date" type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }}
                error={!!errors.incidentDate} {...register('incidentDate')} />
              <FormControl fullWidth error={!!errors.siteId}>
                <InputLabel>Site</InputLabel>
                <Controller name="siteId" control={control} render={({ field }) => (
                  <Select label="Site" {...field}>
                    {sites.map(s => <MenuItem key={s.siteId} value={s.siteId}>{s.siteCode}</MenuItem>)}
                  </Select>
                )} />
              </FormControl>
              <FormControl fullWidth>
                <InputLabel>Criticality</InputLabel>
                <Controller name="criticality" control={control} render={({ field }) => (
                  <Select label="Criticality" {...field}>
                    {['LOW','MEDIUM','HIGH','CRITICAL'].map(c => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                  </Select>
                )} />
              </FormControl>
            </Stack>
            <TextField label="Location" fullWidth {...register('location')} />
            <Stack direction="row" spacing={2}>
              <TextField label="Start Time" type="datetime-local" fullWidth slotProps={{ inputLabel: { shrink: true } }} {...register('startTime')} />
              <TextField label="End Time"   type="datetime-local" fullWidth slotProps={{ inputLabel: { shrink: true } }} {...register('endTime')} />
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Controller name="status" control={control} render={({ field }) => (
                  <Select label="Status" {...field}>
                    {['OPEN','IN_PROGRESS','CLOSED'].map(s => <MenuItem key={s} value={s}>{s.replace('_',' ')}</MenuItem>)}
                  </Select>
                )} />
              </FormControl>
            </Stack>
            <TextField label="Root Cause"       fullWidth multiline rows={2} {...register('rootCause')} />
            <TextField label="Impact"           fullWidth multiline rows={2} {...register('impact')} />
            <TextField label="Corrective Action" fullWidth multiline rows={2} {...register('correctiveAction')} />
            <TextField label="Remarks"          fullWidth multiline rows={2} {...register('remarks')} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { reset(); setEditItem(null); setOpenDialog(false) }}>Cancel</Button>
          <Button variant="contained" onClick={handleSubmit(onSubmit)}
            disabled={createIncident.isPending || updateIncident.isPending}>
            {createIncident.isPending || updateIncident.isPending ? 'Saving...' : editItem ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
