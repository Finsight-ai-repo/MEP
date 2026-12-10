/**
 * WorksSection
 * ─────────────────────────────────────────────────────────────
 * Operator pastes a numbered activity list.
 * System splits by serial number → each line = one work record.
 * Preview shown before saving. One click saves all rows.
 *
 * Parse rules:
 *   "01. text"  "01) text"  "1. text"  "1) text"  → split boundary
 *   Leading serial number stripped from description.
 */

import { useEffect, useRef, useState } from 'react'
import {
  Box, Button, Stack, TextField, Typography, Chip,
  Table, TableBody, TableCell, TableHead, TableRow,
  Paper, Divider, Alert, CircularProgress, IconButton, Tooltip,
} from '@mui/material'
import ContentPasteIcon from '@mui/icons-material/ContentPaste'
import SaveIcon         from '@mui/icons-material/Save'
import DeleteIcon       from '@mui/icons-material/Delete'
import CheckCircleIcon  from '@mui/icons-material/CheckCircle'
import ClearIcon        from '@mui/icons-material/Clear'
import { useWorks, useCreateWork } from '../../../shared/api/hooks'
import type { DailyWork } from '../../../shared/types/api.types'
import dayjs from 'dayjs'
import { useExcelFillStore, emptySectionResult } from '../excelFillStore'

interface Props { siteId: string; date: string }

// ── parse pasted text into individual activity lines ──────────────────────────
function parseActivities(raw: string): string[] {
  if (!raw.trim()) return []

  // Split on lines that START with a serial number pattern:
  // "01." "01)" "1." "1)" "01:" etc.
  const lines = raw
    .split(/\n/)
    .map(l => l.trim())
    .filter(Boolean)

  const result: string[] = []
  let   current          = ''

  for (const line of lines) {
    // Check if this line starts a new numbered item
    const isNewItem = /^(\d{1,3})[.):\-]\s*/.test(line)
    if (isNewItem) {
      if (current) result.push(current.trim())
      // Strip the leading serial number
      current = line.replace(/^(\d{1,3})[.):\-]\s*/, '').trim()
    } else {
      // Continuation of previous item
      current = current ? `${current} ${line}` : line
    }
  }
  if (current) result.push(current.trim())

  // If nothing matched serial pattern, treat each non-empty line as one item
  if (result.length === 0) {
    return lines.filter(l => l.length > 0)
  }

  return result.filter(l => l.length > 0)
}

// ── component ─────────────────────────────────────────────────────────────────
export function WorksSection({ siteId, date }: Props) {
  const [rawText,   setRawText]   = useState('')
  const [preview,   setPreview]   = useState<string[]>([])
  const [saveError, setSaveError] = useState('')
  const [saved,     setSaved]     = useState(false)

  const { data: worksData, refetch, isFetched: worksFetched } = useWorks({
    siteId, dateFrom: date, dateTo: date, page: 1, limit: 200,
  })
  const createWork = useCreateWork()
  const works      = (worksData?.data ?? []) as DailyWork[]

  // Excel review fill: puts the file's works text into the preview for review.
  // Never overwrites: if works are already saved or text is typed, it is a conflict.
  const fill = useExcelFillStore(s => s.fill)
  const reportSection = useExcelFillStore(s => s.reportSection)
  const appliedFillId = useRef<number | null>(null)
  useEffect(() => {
    if (!fill || fill.siteId !== siteId || fill.day.date !== date) return
    if (!worksFetched || appliedFillId.current === fill.id) return
    appliedFillId.current = fill.id
    const result = emptySectionResult()
    const incoming = fill.day.works
    if (!incoming) {
      result.notes.push('The file has no works logged for this date')
    } else if (works.length > 0 || rawText.trim() !== '') {
      result.conflicts.push({
        field: 'Works & Maintenance',
        current: works.length > 0
          ? `${works.length} work entr${works.length === 1 ? 'y' : 'ies'} already saved`
          : 'Text already typed in this section',
        incoming: incoming.length > 160 ? `${incoming.slice(0, 160)}…` : incoming,
      })
    } else {
      setRawText(incoming)
      setPreview(parseActivities(incoming))
      setSaveError('')
      setSaved(false)
      result.filled.push('Works text (review the preview, then save)')
    }
    reportSection('works', result)
  }, [fill, siteId, date, worksFetched, works.length, rawText, reportSection])

  // ── generate preview ────────────────────────────────────────────────────────
  const handlePreview = () => {
    setSaveError('')
    setSaved(false)
    const items = parseActivities(rawText)
    setPreview(items)
  }

  // ── remove one preview item ─────────────────────────────────────────────────
  const removeItem = (idx: number) => {
    setPreview(prev => prev.filter((_, i) => i !== idx))
  }

  // ── save all preview items ──────────────────────────────────────────────────
  const handleSave = async () => {
    if (preview.length === 0) return
    setSaveError('')
    try {
      await Promise.all(
        preview.map(desc =>
          createWork.mutateAsync({
            workDate:    date,
            siteId,
            description: desc,
            status:      'COMPLETED',
          } as Parameters<typeof createWork.mutateAsync>[0])
        )
      )
      setRawText('')
      setPreview([])
      setSaved(true)
      await refetch()
    } catch {
      setSaveError('Failed to save. Please try again.')
    }
  }

  // ── reset ───────────────────────────────────────────────────────────────────
  const handleReset = () => {
    setRawText('')
    setPreview([])
    setSaveError('')
    setSaved(false)
  }

  const isSaving  = createWork.isPending
  const hasPreview = preview.length > 0

  return (
    <Box>
      {/* ── header ──────────────────────────────────────────────────────── */}
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="caption" color="text.secondary">
          {works.length} entr{works.length === 1 ? 'y' : 'ies'} saved for {dayjs(date).format('DD MMM YYYY')}
        </Typography>
        {works.length > 0 && (
          <Chip size="small" icon={<CheckCircleIcon />}
            label={`${works.length} Saved`} color="success" variant="outlined" />
        )}
      </Stack>

      {/* ── paste area ──────────────────────────────────────────────────── */}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction="row" sx={{ alignItems: 'center', mb: 1 }} spacing={1}>
          <ContentPasteIcon sx={{ fontSize: 18, color: 'primary.main' }} />
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Paste Activities
          </Typography>
          <Chip size="small" label="Split by serial number automatically" variant="outlined"
            sx={{ fontSize: '0.68rem' }} />
        </Stack>

        <TextField
          multiline
          minRows={6}
          maxRows={16}
          fullWidth
          placeholder={
            '01. Cafeteria window blinds damaged - repaired. Work has been completed.\n' +
            '02. 7th Floor, East Wing, 780A5 desk switch burned - new switch replaced.\n' +
            '03. 9th Floor, Middle Pantry tap not working - new sensor box replaced.\n' +
            '04. 1st Floor, East Wing, GRR WC No.5 health faucet gun water leaked - new one replaced.\n' +
            '05. 1st Floor, AHU rooms cleaning done by SS Team.'
          }
          value={rawText}
          onChange={e => { setRawText(e.target.value); setPreview([]); setSaved(false) }}
          sx={{ '& .MuiInputBase-root': { fontFamily: 'monospace', fontSize: '0.83rem' } }}
        />

        <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
          <Button
            variant="contained"
            size="small"
            onClick={handlePreview}
            disabled={!rawText.trim()}
          >
            Preview Split
          </Button>
          {(rawText || hasPreview) && (
            <Button variant="outlined" size="small" startIcon={<ClearIcon />}
              onClick={handleReset} color="inherit">
              Clear
            </Button>
          )}
        </Stack>
      </Paper>

      {/* ── preview table ────────────────────────────────────────────────── */}
      {hasPreview && (
        <Paper variant="outlined" sx={{ mb: 2 }}>
          <Stack direction="row" sx={{
            alignItems: 'center', justifyContent: 'space-between',
            px: 2, py: 1, borderBottom: 1, borderColor: 'divider',
          }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Preview
              </Typography>
              <Chip size="small" label={`${preview.length} items`} color="primary" />
              <Typography variant="caption" color="text.secondary">
                Remove any items you don't want to save
              </Typography>
            </Stack>
            <Button
              variant="contained"
              size="small"
              color="success"
              startIcon={isSaving
                ? <CircularProgress size={14} color="inherit" />
                : <SaveIcon />}
              onClick={handleSave}
              disabled={isSaving || preview.length === 0}
            >
              {isSaving ? 'Saving…' : `Save All ${preview.length} Items`}
            </Button>
          </Stack>

          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: 'action.hover' }}>
                <TableCell sx={{ fontWeight: 700, width: 48 }}>No.</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Description</TableCell>
                <TableCell sx={{ width: 48 }} />
              </TableRow>
            </TableHead>
            <TableBody>
              {preview.map((item, idx) => (
                <TableRow key={idx} hover>
                  <TableCell sx={{
                    fontWeight: 700, color: 'text.disabled',
                    fontVariantNumeric: 'tabular-nums',
                  }}>
                    {String(idx + 1).padStart(2, '0')}.
                  </TableCell>
                  <TableCell sx={{ fontSize: '0.85rem', lineHeight: 1.6 }}>
                    {item}
                  </TableCell>
                  <TableCell>
                    <Tooltip title="Remove this item">
                      <IconButton size="small" onClick={() => removeItem(idx)}
                        sx={{ color: 'error.light' }}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}

      {/* ── errors / success ────────────────────────────────────────────── */}
      {saveError && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setSaveError('')}>
          {saveError}
        </Alert>
      )}
      {saved && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSaved(false)}>
          All activities saved successfully.
        </Alert>
      )}

      {/* ── saved entries ───────────────────────────────────────────────── */}
      {works.length > 0 && (
        <>
          <Divider sx={{ mb: 2 }}>
            <Chip label={`Saved — ${dayjs(date).format('DD MMM YYYY')}`} size="small" />
          </Divider>
          <Stack spacing={0.5}>
            {works.map((w, i) => (
              <Stack key={w.work_id} direction="row" spacing={1.5} sx={{
                py: 0.75, px: 1.5,
                bgcolor: i % 2 === 0 ? 'background.paper' : 'action.hover',
                borderRadius: 1,
                alignItems: 'flex-start',
              }}>
                <Typography variant="caption" sx={{
                  fontWeight: 800, color: 'text.disabled', minWidth: 28,
                  fontVariantNumeric: 'tabular-nums', pt: 0.2,
                }}>
                  {String(i + 1).padStart(2, '0')}.
                </Typography>
                <Typography variant="body2" sx={{ lineHeight: 1.7, flex: 1 }}>
                  {w.description}
                </Typography>
                <Chip size="small" icon={<CheckCircleIcon />} label="Saved"
                  color="success" variant="outlined"
                  sx={{ height: 18, fontSize: '0.6rem', alignSelf: 'center' }} />
              </Stack>
            ))}
          </Stack>
        </>
      )}
    </Box>
  )
}
