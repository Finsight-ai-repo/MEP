import { useState } from 'react'
import {
  Box, Button, Card, CardHeader, Chip, Dialog,
  DialogActions, DialogContent, DialogTitle, Divider,
  FormControl, InputLabel, MenuItem, Select, Stack, TextField,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import { useForm, Controller } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { PageHeader } from '../../shared/components/PageHeader'
import { StatusBadge } from '../../shared/components/StatusBadge'
import { LoadingState } from '../../shared/components/LoadingState'
import {
  useWorks, useCreateWork, useUpdateWork,
  useSites,
} from '../../shared/api/hooks'
import { apiClient } from '../../shared/api/client'
import { useQuery } from '@tanstack/react-query'
import { useFilterStore } from '../../shared/stores/filter.store'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import 'ag-grid-community/styles/ag-grid.css'
import 'ag-grid-community/styles/ag-theme-material.css'
import dayjs from 'dayjs'
import type { DailyWork } from '../../shared/types/api.types'

const workSchema = z.object({
  workDate:    z.string().min(1),
  siteId:      z.string().uuid('Site is required'),
  categoryId:  z.string().uuid().optional(),
  locationId:  z.string().uuid().optional(),
  description: z.string().min(1, 'Description is required').max(2000),
  vendor:      z.string().optional(),
  status:      z.enum(['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).default('OPEN'),
  remarks:     z.string().optional(),
})
type WorkForm = z.infer<typeof workSchema>

export function WorksPage() {
  const [openDialog, setOpenDialog]   = useState(false)
  const [editWork, setEditWork]       = useState<DailyWork | null>(null)
  const { siteId, dateFrom, dateTo }  = useFilterStore()

  const { data: worksData, isLoading } = useWorks({ siteId, dateFrom, dateTo, page: 1, limit: 500 })
  const { data: sites = [] }           = useSites(true)
  const { data: categories = [] }      = useQuery({ queryKey: ['work-categories'], queryFn: () => apiClient.get('/works/categories').then(r => r.data.data) })
  const { data: locations = [] }       = useQuery({ queryKey: ['work-locations', siteId], queryFn: () => apiClient.get('/works/locations', { params: { siteId } }).then(r => r.data.data) })

  const createWork  = useCreateWork()
  const updateWork  = useUpdateWork()

  const { register, handleSubmit, control, reset, setValue, formState: { errors } } = useForm<WorkForm>({
    resolver: zodResolver(workSchema),
    defaultValues: { workDate: dayjs().format('YYYY-MM-DD'), status: 'OPEN' },
  })

  const onSubmit = async (data: WorkForm) => {
    if (editWork) {
      await updateWork.mutateAsync({ workId: editWork.work_id, ...data } as Parameters<typeof updateWork.mutateAsync>[0])
    } else {
      await createWork.mutateAsync(data as Parameters<typeof createWork.mutateAsync>[0])
    }
    reset()
    setOpenDialog(false)
    setEditWork(null)
  }

  const openEdit = (work: DailyWork) => {
    setEditWork(work)
    setValue('workDate', work.work_date)
    setValue('siteId', work.site_id)
    setValue('description', work.description)
    setValue('vendor', work.vendor ?? '')
    setValue('status', work.status)
    setValue('remarks', work.remarks ?? '')
    setOpenDialog(true)
  }

  const colDefs: ColDef[] = [
    { field: 'work_date',      headerName: 'Date',       width: 110, sort: 'desc' },
    { field: 'site_name',      headerName: 'Site',       width: 110 },
    { field: 'category_name',  headerName: 'Category',   width: 160 },
    { field: 'location_name',  headerName: 'Location',   width: 140 },
    { field: 'description',    headerName: 'Description', flex: 1, minWidth: 200 },
    { field: 'vendor',         headerName: 'Vendor',     width: 120 },
    {
      field: 'status', headerName: 'Status', width: 130,
      cellRenderer: (p: ICellRendererParams) => <StatusBadge status={p.value} />,
    },
    {
      headerName: 'Actions', width: 90, sortable: false, filter: false,
      cellRenderer: (p: ICellRendererParams<DailyWork>) => (
        <Button size="small" onClick={() => openEdit(p.data!)}>Edit</Button>
      ),
    },
  ]

  const works = worksData?.data ?? []
  const statusCount = works.reduce((acc, w) => {
    acc[w.status] = (acc[w.status] ?? 0) + 1
    return acc
  }, {} as Record<string, number>)

  return (
    <Box>
      <PageHeader
        title="Daily Works"
        subtitle="Track maintenance, repair, and operational work orders"
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Works' }]}
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => { reset(); setEditWork(null); setOpenDialog(true) }}>
            Add Work
          </Button>
        }
      />

      {/* Status Summary Chips */}
      <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap' }}>
        {(['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const).map(s => (
          <Chip key={s} label={`${s.replace('_',' ')}: ${statusCount[s] ?? 0}`}
            color={s === 'COMPLETED' ? 'success' : s === 'OPEN' ? 'info' : s === 'IN_PROGRESS' ? 'primary' : 'default'}
            variant="outlined"
          />
        ))}
      </Stack>

      <Card>
        <CardHeader
          title="Work Orders"
          slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 } }}
          subheader={`${works.length} records in selected period`}
        />
        <Divider />
        <Box className="ag-theme-material" sx={{ height: 500, '& .ag-root-wrapper': { border: 'none' } }}>
          {isLoading ? <LoadingState /> : (
            <AgGridReact
              rowData={works}
              columnDefs={colDefs}
              defaultColDef={{ resizable: true, sortable: true, filter: true }}
              pagination paginationPageSize={20}
              domLayout="normal"
            />
          )}
        </Box>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={openDialog} onClose={() => { reset(); setEditWork(null); setOpenDialog(false) }} maxWidth="sm" fullWidth>
        <DialogTitle>{editWork ? 'Edit Work Order' : 'Add Work Order'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <Stack direction="row" spacing={2}>
              <TextField label="Date" type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }}
                error={!!errors.workDate} {...register('workDate')} />
              <FormControl fullWidth error={!!errors.siteId}>
                <InputLabel>Site</InputLabel>
                <Controller name="siteId" control={control} render={({ field }) => (
                  <Select label="Site" {...field}>
                    {sites.map(s => <MenuItem key={s.siteId} value={s.siteId}>{s.siteCode}</MenuItem>)}
                  </Select>
                )} />
              </FormControl>
            </Stack>
            <Stack direction="row" spacing={2}>
              <FormControl fullWidth>
                <InputLabel>Category</InputLabel>
                <Controller name="categoryId" control={control} render={({ field }) => (
                  <Select label="Category" {...field} value={field.value ?? ''}>
                    <MenuItem value="">None</MenuItem>
                    {(categories as { category_id: string; name: string }[]).map(c => (
                      <MenuItem key={c.category_id} value={c.category_id}>{c.name}</MenuItem>
                    ))}
                  </Select>
                )} />
              </FormControl>
              <FormControl fullWidth>
                <InputLabel>Location</InputLabel>
                <Controller name="locationId" control={control} render={({ field }) => (
                  <Select label="Location" {...field} value={field.value ?? ''}>
                    <MenuItem value="">None</MenuItem>
                    {(locations as { location_id: string; name: string }[]).map(l => (
                      <MenuItem key={l.location_id} value={l.location_id}>{l.name}</MenuItem>
                    ))}
                  </Select>
                )} />
              </FormControl>
            </Stack>
            <TextField label="Description" fullWidth multiline rows={3}
              error={!!errors.description} helperText={errors.description?.message}
              {...register('description')} />
            <Stack direction="row" spacing={2}>
              <TextField label="Vendor" fullWidth {...register('vendor')} />
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Controller name="status" control={control} render={({ field }) => (
                  <Select label="Status" {...field}>
                    {['OPEN','IN_PROGRESS','COMPLETED','CANCELLED'].map(s => (
                      <MenuItem key={s} value={s}>{s.replace('_',' ')}</MenuItem>
                    ))}
                  </Select>
                )} />
              </FormControl>
            </Stack>
            <TextField label="Remarks" fullWidth multiline rows={2} {...register('remarks')} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { reset(); setEditWork(null); setOpenDialog(false) }}>Cancel</Button>
          <Button variant="contained" onClick={handleSubmit(onSubmit)}
            disabled={createWork.isPending || updateWork.isPending}>
            {createWork.isPending || updateWork.isPending ? 'Saving...' : editWork ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
