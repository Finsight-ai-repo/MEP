import {
  Alert, Box, Button, Chip, Paper, Stack, Table, TableBody, TableCell,
  TableHead, TableRow, Typography,
} from '@mui/material'
import dayjs from 'dayjs'
import { useExcelFillStore, FILL_SECTION_LABELS, type FillSection } from './excelFillStore'

interface Props {
  entryDate: string
  onSwitchDate: (date: string) => void
}

const SECTION_ORDER: FillSection[] = ['ups', 'power', 'tanks', 'equipment', 'consumption', 'works']

/**
 * Review panel shown after an Excel fill. Lists per section what was filled,
 * which fields conflicted with values already on the form, and which names
 * did not match a master. Conflicting fields are not changed; the employee
 * decides by editing them in the section.
 */
export function ExcelFillReview({ entryDate, onSwitchDate }: Props) {
  const fill = useExcelFillStore(s => s.fill)
  const results = useExcelFillStore(s => s.results)
  const clearFill = useExcelFillStore(s => s.clearFill)

  if (!fill) return null

  const fileDate = fill.day.date
  const dateMismatch = fileDate !== entryDate
  const totalConflicts = SECTION_ORDER.reduce((n, s) => n + (results[s]?.conflicts.length ?? 0), 0)
  const totalFilled = SECTION_ORDER.reduce((n, s) => n + (results[s]?.filled.length ?? 0), 0)

  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 2, borderColor: 'primary.main' }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Box>
          <Typography sx={{ fontWeight: 800 }}>Review Excel fill</Typography>
          <Typography variant="caption" color="text.secondary">
            {fill.day.fileName} · HYDRB.B · {dayjs(fileDate).format('DD MMM YYYY')} · nothing is saved yet
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Chip size="small" color="success" label={`${totalFilled} filled`} />
          <Chip size="small" color={totalConflicts ? 'warning' : 'default'} label={`${totalConflicts} conflicts`} />
          <Button size="small" onClick={clearFill}>Dismiss</Button>
        </Stack>
      </Stack>

      {dateMismatch && (
        <Alert
          severity="warning"
          sx={{ mt: 2 }}
          action={<Button color="inherit" size="small" onClick={() => onSwitchDate(fileDate)}>Use file date</Button>}
        >
          The file is for {dayjs(fileDate).format('DD MMM YYYY')} but this page is set to {dayjs(entryDate).format('DD MMM YYYY')}.
          Nothing has been filled for this date.
        </Alert>
      )}

      {!dateMismatch && SECTION_ORDER.map(section => {
        const r = results[section]
        if (!r) return null
        return (
          <Box key={section} sx={{ mt: 2 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{FILL_SECTION_LABELS[section]}</Typography>
              <Chip size="small" variant="outlined" label={`${r.filled.length} filled`} />
              <Chip size="small" variant="outlined" label={`${r.sameAsFile} already match`} />
              {r.conflicts.length > 0 && <Chip size="small" color="warning" label={`${r.conflicts.length} conflict${r.conflicts.length === 1 ? '' : 's'}`} />}
            </Stack>

            {r.filled.length > 0 && (
              <Typography variant="caption" color="text.secondary" component="div">
                Filled: {r.filled.join(', ')}
              </Typography>
            )}

            {r.conflicts.length > 0 && (
              <Table size="small" sx={{ mt: 1 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Field</TableCell>
                    <TableCell>On the form</TableCell>
                    <TableCell>In the file</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {r.conflicts.map((c, i) => (
                    <TableRow key={`${c.field}-${i}`}>
                      <TableCell>{c.field}</TableCell>
                      <TableCell>{c.current}</TableCell>
                      <TableCell>{c.incoming}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}

            {r.unmatched.length > 0 && (
              <Alert severity="info" sx={{ mt: 1, py: 0 }}>
                Not matched to this site&apos;s setup: {r.unmatched.join(', ')}
              </Alert>
            )}
            {r.notes.map((note, i) => (
              <Alert key={`${note}-${i}`} severity="info" sx={{ mt: 1, py: 0 }}>{note}</Alert>
            ))}
          </Box>
        )
      })}

      {!dateMismatch && totalConflicts > 0 && (
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 2 }}>
          Conflicting fields were not changed. Edit them in their section if the file is right, then save that section.
        </Typography>
      )}
    </Paper>
  )
}
