import { useState, useRef } from 'react'
import {
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Box,
  Typography,
  LinearProgress,
  CircularProgress,
  Stack,
  IconButton,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
} from '@mui/material'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import ErrorIcon from '@mui/icons-material/Error'
import CloseIcon from '@mui/icons-material/Close'
import BoltIcon from '@mui/icons-material/Bolt'
import BatteryChargingFullIcon from '@mui/icons-material/BatteryChargingFull'
import OpacityIcon from '@mui/icons-material/Opacity'
import MemoryIcon from '@mui/icons-material/Memory'
import SummarizeIcon from '@mui/icons-material/Summarize'
import { parseHydrbBExcel, type HydrbBData } from '../utils/hydrbExcelParser'

interface HydrbExcelUploadProps {
  onDataParsed: (data: HydrbBData) => void
  buttonText?: string
  buttonVariant?: 'text' | 'outlined' | 'contained'
  buttonSize?: 'small' | 'medium' | 'large'
  disabled?: boolean
}

export function HydrbExcelUpload({
  onDataParsed,
  buttonText = 'Upload HYDRB.B Excel',
  buttonVariant = 'outlined',
  buttonSize = 'medium',
  disabled = false,
}: HydrbExcelUploadProps) {
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [parsing, setParsing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [parsedData, setParsedData] = useState<HydrbBData | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0]
    if (!selectedFile) return

    setFile(selectedFile)
    setError(null)
    setSuccess(false)
    setParsedData(null)
  }

  const handleUpload = async () => {
    if (!file) return

    setParsing(true)
    setError(null)

    try {
      const data = await parseHydrbBExcel(file)
      
      setParsedData(data)
      setSuccess(true)
      onDataParsed(data)

      // Auto-close after 3 seconds on success
      setTimeout(() => {
        handleClose()
      }, 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse HYDRB.B Excel file')
      setSuccess(false)
    } finally {
      setParsing(false)
    }
  }

  const handleClose = () => {
    setOpen(false)
    setFile(null)
    setError(null)
    setSuccess(false)
    setParsedData(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleButtonClick = () => {
    setOpen(true)
  }

  return (
    <>
      <Button
        variant={buttonVariant}
        size={buttonSize}
        startIcon={<UploadFileIcon />}
        onClick={handleButtonClick}
        disabled={disabled}
        sx={{ borderRadius: '8px' }}
      >
        {buttonText}
      </Button>

      <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            Upload HYDRB.B Daily Report
          </Typography>
          <IconButton size="small" onClick={handleClose}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2}>
            {/* File Input */}
            <Box>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileSelect}
                style={{ display: 'none' }}
                id="hydrb-excel-file-input"
              />
              <label htmlFor="hydrb-excel-file-input">
                <Button
                  variant="outlined"
                  component="span"
                  fullWidth
                  sx={{
                    height: 120,
                    borderStyle: 'dashed',
                    borderWidth: 2,
                    borderRadius: '12px',
                    '&:hover': {
                      borderStyle: 'dashed',
                      borderWidth: 2,
                    },
                  }}
                >
                  <Stack spacing={1} sx={{ alignItems: 'center' }}>
                    <UploadFileIcon sx={{ fontSize: 40, opacity: 0.5 }} />
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {file ? file.name : 'Click to select HYDRB.B Excel file'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Supported: .xlsx, .xls
                    </Typography>
                  </Stack>
                </Button>
              </label>
            </Box>

            {/* File Info */}
            {file && !parsing && !success && (
              <Alert severity="info" sx={{ borderRadius: '8px' }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {file.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Size: {(file.size / 1024).toFixed(2)} KB
                </Typography>
              </Alert>
            )}

            {/* Parsing Progress */}
            {parsing && (
              <Box>
                <Typography variant="body2" sx={{ mb: 1, fontWeight: 600 }}>
                  Parsing HYDRB.B Excel file...
                </Typography>
                <LinearProgress />
                <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                  Extracting: Power meters, UPS, Tanks, Equipment, Consumption data...
                </Typography>
              </Box>
            )}

            {/* Success */}
            {success && parsedData && (
              <Alert severity="success" icon={<CheckCircleIcon />} sx={{ borderRadius: '8px' }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
                  HYDRB.B Excel parsed successfully!
                </Typography>
                
                <List dense>
                  <ListItem>
                    <ListItemIcon><BoltIcon color="primary" /></ListItemIcon>
                    <ListItemText 
                      primary={`${parsedData.transformers.length} Power Meters`}
                      secondary={`${parsedData.consumptionSummary.totalPowerConsumption} kWh total`}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemIcon><BatteryChargingFullIcon color="primary" /></ListItemIcon>
                    <ListItemText 
                      primary={`${parsedData.upsData.length} UPS Units`}
                      secondary="Load data extracted"
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemIcon><OpacityIcon color="primary" /></ListItemIcon>
                    <ListItemText 
                      primary={`${parsedData.tanks.length} Water Tanks`}
                      secondary={`${parsedData.consumptionSummary.totalWaterConsumption} kL total`}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemIcon><MemoryIcon color="primary" /></ListItemIcon>
                    <ListItemText 
                      primary={`${parsedData.equipment.length} Equipment`}
                      secondary="Status data extracted"
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemIcon><SummarizeIcon color="primary" /></ListItemIcon>
                    <ListItemText 
                      primary="Consumption Summary"
                      secondary={`DG: ${parsedData.consumptionSummary.dgRunHours}hrs, HSD: ${parsedData.consumptionSummary.hsdConsumption}L`}
                    />
                  </ListItem>
                </List>

                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  All sections will be auto-filled in 3 seconds...
                </Typography>
              </Alert>
            )}

            {/* Error */}
            {error && (
              <Alert severity="error" icon={<ErrorIcon />} sx={{ borderRadius: '8px' }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {error}
                </Typography>
                <Typography variant="caption" sx={{ mt: 1, display: 'block' }}>
                  Please ensure you're uploading the correct HYDRB.B daily report format.
                </Typography>
              </Alert>
            )}

            {/* Instructions */}
            {!file && !parsing && !success && (
              <Alert severity="info" sx={{ borderRadius: '8px' }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
                  HYDRB.B Daily Report Format:
                </Typography>
                <Typography variant="caption" component="div" sx={{ mb: 0.5 }}>
                  ✓ HT Feeders section
                </Typography>
                <Typography variant="caption" component="div" sx={{ mb: 0.5 }}>
                  ✓ Tanks section (capacity & level)
                </Typography>
                <Typography variant="caption" component="div" sx={{ mb: 0.5 }}>
                  ✓ Equipment status
                </Typography>
                <Typography variant="caption" component="div" sx={{ mb: 0.5 }}>
                  ✓ Transformer readings (initial, final, MF)
                </Typography>
                <Typography variant="caption" component="div" sx={{ mb: 0.5 }}>
                  ✓ UPS data (load, observations)
                </Typography>
                <Typography variant="caption" component="div">
                  ✓ Daily consumption summary
                </Typography>
              </Alert>
            )}
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleClose} disabled={parsing}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleUpload}
            disabled={!file || parsing || success}
            startIcon={parsing ? <CircularProgress size={16} /> : <UploadFileIcon />}
          >
            {parsing ? 'Parsing...' : 'Parse & Fill All Sections'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
