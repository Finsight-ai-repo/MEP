/**
 * BreakdownSection
 * ─────────────────────────────────────────────────────────────
 * PM Logic:
 *
 *  A breakdown logged on a previous day as OPEN/IN_PROGRESS
 *  automatically carries forward and appears on today's entry.
 *  The operator sees it, can update it, and when they close it
 *  it disappears from future days.
 *
 *  What shows:
 *   ✅ OPEN breakdowns from ANY previous date (carry-forward)
 *   ✅ IN_PROGRESS breakdowns from ANY previous date
 *   ✅ All breakdowns logged ON today's date (any status)
 *   ❌ CLOSED breakdowns from previous dates → hidden
 *
 *  Visual distinction:
 *   🔴 Carry-forward (from previous day) — orange banner "Open since DD MMM"
 *   🟡 Logged today
 *   ✅ Closed today (green, stays visible for the day it was closed)
 */

import { useState } from 'react'
import {
  Box, Button, Stack, TextField, Typography, Chip,
  Dialog, DialogActions, DialogContent, DialogTitle,
  FormControl, InputLabel, MenuItem, Select,
  Table, TableBody, TableCell, TableHead, TableRow,
  IconButton, Tooltip, Alert,
} from '@mui/material'
import AddIcon         from '@mui/icons-material/Add'
import EditIcon        from '@mui/icons-material/Edit'
import WarningIcon     from '@mui/icons-material/Warning'
import AccessTimeIcon  from '@mui/icons-material/AccessTime'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import { useForm, Controller } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useBreakdowns, useCreateIncident, useUpdateIncident } from '../../../shared/api/hooks'
import type { Incident } from '../../../shared/types/api.types'
import dayjs from 'dayjs'

interface Props { siteId: string; date: string }

const STATUS_COLORS = {
  OPEN:        { chip: 'error'   as const, label: 'Open'        },
  IN_PROGRESS: { chip: 'warning' as const, label: 'In Progress' },
  CLOSED:      { chip: 'success' as const, label: 'Closed'      },
}
const CRIT_COLOR: Record<string, 'default' | 'info' | 'warning' | 'error'> = {
  LOW: 'default', MEDIUM: 'info', HIGH: 'warning', CRITICAL: 'error',
}

const schema = z.object({
  description:      z.string().min(1, 'Required'),
  location:         z.string().optional(),
  criticality:      z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('LOW'),
  startTime:        z.string().optional(),
  endTime:          z.string().optional(),
  rootCause:        z.string().optional(),
  correctiveAction: z.string().optional(),
  status:           z.enum(['OPEN', 'IN_PROGRESS', 'CLOSED']).default('OPEN'),
  remarks:          z.string().optional(),
})
type Form = z.infer<typeof schema>

export function BreakdownSection({ siteId, date }: Props) {
  const [open,     setOpen]     = useState(false)
  const [editItem, setEditItem] = useState<Incident | null>(null)

  const { data: breakdowns = [], refetch } = useBreakdowns(siteId, date)
  const createIncident = useCreateIncident()
  const updateIncident = useUpdateIncident()

  const { register, handleSubmit, control, reset, setValue } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { criticality: 'LOW', status: 'OPEN' },
  })

  // Split: carry-forward (prev days, still open) vs today's entries
  const today        = date
  const carryForward = breakdowns.filter(b =>
    b.incident_date !== today && (b.status === 'OPEN' || b.status === 'IN_PROGRESS')
  )
  const todayItems = breakdowns.filter(b => b.incident_date === today)
  const openCount  = breakdowns.filter(b => b.status === 'OPEN' || b.status === 'IN_PROGRESS').length

  const openAdd = () => {
    reset({ criticality: 'LOW', status: 'OPEN' })
    setEditItem(null)
    setOpen(true)
  }

  const openEdit = (b: Incident) => {
    setEditItem(b)
    setValue('description',      b.remarks           ?? '')   // map remarks → description display
    setValue('location',         b.location          ?? '')
    setValue('criticality',      b.criticality)
    setValue('startTime',        b.start_time        ?? '')
    setValue('endTime',          b.end_time          ?? '')
    setValue('rootCause',        b.root_cause        ?? '')
    setValue('correctiveAction', b.corrective_action ?? '')
    setValue('status',           b.status as Form['status'])
    setValue('remarks',          b.remarks           ?? '')
    setOpen(true)
  }

  const onSubmit = async (data: Form) => {
    if (editItem) {
      await updateIncident.mutateAsync({
        incident_id:      editItem.incident_id,
        location:         data.location         || undefined,
        criticality:      data.criticality,
        startTime:        data.startTime        || undefined,
        endTime:          data.endTime          || undefined,
        rootCause:        data.rootCause        || undefined,
        correctiveAction: data.correctiveAction || undefined,
        status:           data.status,
        remarks:          data.description      || undefined,
      } as Parameters<typeof updateIncident.mutateAsync>[0])
    } else {
      await createIncident.mutateAsync({
        incidentDate:     date,
        siteId,
        location:         data.location         || undefined,
        criticality:      data.criticality,
        startTime:        data.startTime        || undefined,
        endTime:          data.endTime          || undefined,
        rootCause:        data.rootCause        || undefined,
        correctiveAction: data.correctiveAction || undefined,
        status:           data.status,
        remarks:          data.description      || undefined,
      } as Parameters<typeof createIncident.mutateAsync>[0])
    }
    setOpen(false)
    reset()
    refetch()
  }

  return (
    <Box>
      {/* ── header bar ──────────────────────────────────────────────────── */}
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          {openCount > 0 ? (
            <Chip
              icon={<WarningIcon />}
              label={`${openCount} Open / In Progress`}
              color="error"
              size="small"
              sx={{ fontWeight: 700 }}
            />
          ) : (
            <Chip
              icon={<CheckCircleIcon />}
              label="No open breakdowns"
              color="success"
              size="small"
              variant="outlined"
            />
          )}
          <Typography variant="caption" color="text.secondary">
            {dayjs(date).format('DD MMM YYYY')}
          </Typography>
        </Stack>
        <Button size="small" variant="contained" color="error"
          startIcon={<AddIcon />} onClick={openAdd}>
          Log Breakdown
        </Button>
      </Stack>

      {/* ── carry-forward banner ─────────────────────────────────────────── */}
      {carryForward.length > 0 && (
        <Alert
          severity="warning"
          icon={<AccessTimeIcon />}
          sx={{ mb: 2, '& .MuiAlert-message': { width: '100%' } }}
        >
          <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 1 }}>
            {carryForward.length} breakdown{carryForward.length > 1 ? 's' : ''} carried forward from previous days — still open
          </Typography>
          <Stack spacing={1}>
            {carryForward.map(b => (
              <Stack key={b.incident_id} direction="row"
                sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <Chip size="small" label={b.incident_no} variant="outlined" sx={{ fontWeight: 700, fontSize: '0.7rem' }} />
                  <Chip size="small" label={`Open since ${dayjs(b.incident_date).format('DD MMM YYYY')}`}
                    color="warning" sx={{ fontSize: '0.7rem' }} />
                  <Chip size="small" label={b.criticality} color={CRIT_COLOR[b.criticality]} sx={{ fontSize: '0.7rem' }} />
                  <Typography variant="caption" sx={{ color: 'text.primary' }}>
                    {b.location ?? '—'}
                  </Typography>
                  {b.remarks && (
                    <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                      {b.remarks.length > 80 ? b.remarks.substring(0, 80) + '…' : b.remarks}
                    </Typography>
                  )}
                </Stack>
                <Tooltip title="Update this breakdown">
                  <IconButton size="small" color="warning" onClick={() => openEdit(b)}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Stack>
            ))}
          </Stack>
        </Alert>
      )}

      {/* ── today's breakdowns table ──────────────────────────────────────── */}
      {todayItems.length > 0 && (
        <Box sx={{ overflowX: 'auto', mb: 1 }}>
          <Typography variant="caption" color="text.secondary"
            sx={{ display: 'block', mb: 0.5, fontWeight: 600 }}>
            Logged today
          </Typography>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ '& th': { fontWeight: 700, bgcolor: 'action.hover' } }}>
                <TableCell sx={{ width: 100 }}>No.</TableCell>
                <TableCell>Description / Location</TableCell>
                <TableCell sx={{ width: 100 }}>Criticality</TableCell>
                <TableCell sx={{ width: 110 }}>Status</TableCell>
                <TableCell sx={{ width: 120 }}>Duration</TableCell>
                <TableCell sx={{ width: 48 }} />
              </TableRow>
            </TableHead>
            <TableBody>
              {todayItems.map(b => (
                <TableRow key={b.incident_id} hover sx={{
                  bgcolor: b.status === 'CLOSED' ? 'success.50' : undefined,
                }}>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.8rem' }}>{b.incident_no}</TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontSize: '0.82rem' }}>
                      {b.remarks ?? '—'}
                    </Typography>
                    {b.location && (
                      <Typography variant="caption" color="text.secondary">{b.location}</Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Chip size="small" label={b.criticality}
                      color={CRIT_COLOR[b.criticality] ?? 'default'} />
                  </TableCell>
                  <TableCell>
                    <Chip size="small"
                      label={STATUS_COLORS[b.status as keyof typeof STATUS_COLORS]?.label ?? b.status}
                      color={STATUS_COLORS[b.status as keyof typeof STATUS_COLORS]?.chip ?? 'default'}
                    />
                  </TableCell>
                  <TableCell sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>
                    {b.duration_minutes != null ? `${b.duration_minutes} min` : '—'}
                  </TableCell>
                  <TableCell>
                    <Tooltip title="Edit">
                      <IconButton size="small" onClick={() => openEdit(b)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}

      {breakdowns.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic', py: 1 }}>
          No breakdowns for this date.
        </Typography>
      )}

      {/* ── Log / Edit dialog ────────────────────────────────────────────── */}
      <Dialog open={open} onClose={() => { setOpen(false); reset() }} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ pb: 1 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <WarningIcon color="error" fontSize="small" />
            <span>{editItem ? `Update — ${editItem.incident_no}` : 'Log New Breakdown'}</span>
          </Stack>
          {editItem && editItem.incident_date !== date && (
            <Typography variant="caption" color="warning.main" sx={{ display: 'block', mt: 0.5 }}>
              Logged on {dayjs(editItem.incident_date).format('DD MMM YYYY')} — updating carry-forward
            </Typography>
          )}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>

            <TextField
              label="Description *"
              fullWidth
              multiline
              rows={2}
              size="small"
              placeholder="e.g. Chiller-1 tripped, compressor fault"
              {...register('description')}
            />

            <Stack direction="row" spacing={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Status</InputLabel>
                <Controller name="status" control={control} render={({ field }) => (
                  <Select label="Status" {...field}>
                    <MenuItem value="OPEN">
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <Chip size="small" label="Open" color="error" sx={{ pointerEvents: 'none' }} />
                        <Typography variant="caption">Not yet attended</Typography>
                      </Stack>
                    </MenuItem>
                    <MenuItem value="IN_PROGRESS">
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <Chip size="small" label="In Progress" color="warning" sx={{ pointerEvents: 'none' }} />
                        <Typography variant="caption">Being worked on</Typography>
                      </Stack>
                    </MenuItem>
                    <MenuItem value="CLOSED">
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <Chip size="small" label="Closed" color="success" sx={{ pointerEvents: 'none' }} />
                        <Typography variant="caption">Resolved — will not carry forward</Typography>
                      </Stack>
                    </MenuItem>
                  </Select>
                )} />
              </FormControl>
              <FormControl fullWidth size="small">
                <InputLabel>Criticality</InputLabel>
                <Controller name="criticality" control={control} render={({ field }) => (
                  <Select label="Criticality" {...field}>
                    {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map(c => (
                      <MenuItem key={c} value={c}>
                        <Chip size="small" label={c} color={CRIT_COLOR[c]} sx={{ pointerEvents: 'none' }} />
                      </MenuItem>
                    ))}
                  </Select>
                )} />
              </FormControl>
            </Stack>

            <TextField label="Location" fullWidth size="small"
              placeholder="e.g. 7th Floor, East Wing" {...register('location')} />

            <Stack direction="row" spacing={2}>
              <TextField label="Start Time" type="datetime-local" fullWidth size="small"
                slotProps={{ inputLabel: { shrink: true } }} {...register('startTime')} />
              <TextField label="End Time" type="datetime-local" fullWidth size="small"
                slotProps={{ inputLabel: { shrink: true } }} {...register('endTime')} />
            </Stack>

            <TextField label="Root Cause" fullWidth multiline rows={2} size="small"
              {...register('rootCause')} />
            <TextField label="Corrective Action" fullWidth multiline rows={2} size="small"
              {...register('correctiveAction')} />
            <TextField label="Remarks" fullWidth size="small" {...register('remarks')} />

          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setOpen(false); reset() }}>Cancel</Button>
          <Button
            variant="contained"
            color={editItem?.status === 'OPEN' ? 'warning' : 'error'}
            onClick={handleSubmit(onSubmit)}
            disabled={createIncident.isPending || updateIncident.isPending}
          >
            {createIncident.isPending || updateIncident.isPending
              ? 'Saving…'
              : editItem ? 'Update Breakdown' : 'Log Breakdown'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
