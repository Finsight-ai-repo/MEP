import { useEffect, useRef, useState, type DragEvent } from 'react'
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, List, ListItem, ListItemText, Stack, Typography,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import dayjs from 'dayjs'
import { parseHydrbBWorkbook, type HydrbBDay } from '../utils/hydrbBWorkbook'

interface HydrbExcelUploadProps {
  open: boolean
  file: File | null
  onPickFile: (file: File) => void
  onClose: () => void
  /** Called with the parsed day when the employee confirms the fill */
  onFill: (day: HydrbBDay) => void
}

/**
 * HYDRB.B workbook upload dialog. Parses the file, shows what was read and any
 * warnings, then hands the parsed day to the page, which fills the form for review.
 * Nothing is saved here.
 */
export function HydrbExcelUpload({ open, file, onPickFile, onClose, onFill }: HydrbExcelUploadProps) {
  const [day, setDay] = useState<HydrbBDay | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [parsing, setParsing] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open || !file) return
    let cancelled = false
    setParsing(true)
    setError(null)
    setDay(null)
    parseHydrbBWorkbook(file)
      .then(result => { if (!cancelled) setDay(result) })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not read this file.')
      })
      .finally(() => { if (!cancelled) setParsing(false) })
    return () => { cancelled = true }
  }, [open, file])

  const pickFromEvent = (list: FileList | null | undefined) => {
    const picked = list?.[0]
    if (!picked) return
    if (!/\.xlsx?$/i.test(picked.name)) {
      setError('Please choose an Excel file (.xlsx or .xls).')
      return
    }
    onPickFile(picked)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragOver(false)
    pickFromEvent(event.dataTransfer.files)
  }

  const handleClose = () => {
    setDay(null)
    setError(null)
    setParsing(false)
    if (inputRef.current) inputRef.current.value = ''
    onClose()
  }

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>Upload HYDRB.B Daily Report</Typography>
        <IconButton size="small" onClick={handleClose} aria-label="Close">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent>
        <Stack spacing={2}>
          <Box
            onDragOver={e => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            sx={{
              border: 2, borderStyle: 'dashed', borderRadius: 2, p: 3, textAlign: 'center',
              cursor: 'pointer', borderColor: dragOver ? 'primary.main' : 'divider',
              bgcolor: dragOver ? 'action.hover' : 'transparent',
            }}
          >
            <UploadFileIcon sx={{ fontSize: 36, color: 'primary.main' }} />
            <Typography sx={{ fontWeight: 700 }}>Drop the HYDRB.B .xlsx here, or click to choose</Typography>
            <Typography variant="caption" color="text.secondary">
              Nothing is saved. The form is filled for you to review.
            </Typography>
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls"
              hidden
              onChange={e => pickFromEvent(e.target.files)}
            />
          </Box>

          {parsing && <Alert severity="info">Reading {file?.name}…</Alert>}
          {error && <Alert severity="error">{error}</Alert>}

          {day && (
            <>
              <Alert severity="success">
                Read <strong>{day.fileName}</strong> for <strong>{dayjs(day.date).format('DD MMM YYYY')}</strong>.
              </Alert>
              <List dense disablePadding>
                <ListItem disableGutters>
                  <ListItemText primary="UPS loads" secondary={`${day.upsLoads.length} units`} />
                </ListItem>
                <ListItem disableGutters>
                  <ListItemText primary="Tank levels" secondary={`${day.tanks.length} tanks`} />
                </ListItem>
                <ListItem disableGutters>
                  <ListItemText primary="Equipment status" secondary={`${day.equipment.length} categories`} />
                </ListItem>
                <ListItem disableGutters>
                  <ListItemText primary="Power meters" secondary={`${day.meters.length} feeders`} />
                </ListItem>
                <ListItem disableGutters>
                  <ListItemText
                    primary="Consumption summary"
                    secondary={`${Object.keys(day.consumption).length} values`}
                  />
                </ListItem>
                <ListItem disableGutters>
                  <ListItemText
                    primary="Works"
                    secondary={day.works ? 'Works text found for this date' : 'No works logged for this date'}
                  />
                </ListItem>
              </List>
              {day.warnings.length > 0 && (
                <Alert severity="warning">
                  <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
                    {day.warnings.length} thing{day.warnings.length === 1 ? '' : 's'} to check
                  </Typography>
                  <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                    {day.warnings.map((w, i) => <li key={i}>{w}</li>)}
                  </Box>
                </Alert>
              )}
            </>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!day || parsing}
          onClick={() => { if (day) { onFill(day); handleClose() } }}
        >
          Fill form for review
        </Button>
      </DialogActions>
    </Dialog>
  )
}
