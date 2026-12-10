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
  Chip,
  IconButton,
} from '@mui/material'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import ErrorIcon from '@mui/icons-material/Error'
import CloseIcon from '@mui/icons-material/Close'
import { parseExcelFile, type ParsedExcelData } from '../utils/excelParser'

interface ExcelUploadProps {
  onDataParsed: (data: ParsedExcelData[]) => void
  acceptedFormats?: string[]
  buttonText?: string
  buttonVariant?: 'text' | 'outlined' | 'contained'
  buttonSize?: 'small' | 'medium' | 'large'
  disabled?: boolean
}

export function ExcelUpload({
  onDataParsed,
  acceptedFormats = ['.xlsx', '.xls', '.csv'],
  buttonText = 'Upload Excel',
  buttonVariant = 'outlined',
  buttonSize = 'medium',
  disabled = false,
}: ExcelUploadProps) {
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [parsing, setParsing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [parsedData, setParsedData] = useState<ParsedExcelData[] | null>(null)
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
      const data = await parseExcelFile(file)
      
      if (data.length === 0 || data.every(sheet => sheet.rows.length === 0)) {
        throw new Error('No data found in Excel file')
      }

      setParsedData(data)
      setSuccess(true)
      onDataParsed(data)

      // Auto-close after 2 seconds on success
      setTimeout(() => {
        handleClose()
      }, 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse Excel file')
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

      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            Upload Excel File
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
                accept={acceptedFormats.join(',')}
                onChange={handleFileSelect}
                style={{ display: 'none' }}
                id="excel-file-input"
              />
              <label htmlFor="excel-file-input">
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
                      {file ? file.name : 'Click to select Excel file'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Supported: {acceptedFormats.join(', ')}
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
                  Parsing Excel file...
                </Typography>
                <LinearProgress />
              </Box>
            )}

            {/* Success */}
            {success && parsedData && (
              <Alert severity="success" icon={<CheckCircleIcon />} sx={{ borderRadius: '8px' }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
                  Excel file parsed successfully!
                </Typography>
                <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }} useFlexGap>
                  {parsedData.map((sheet, index) => (
                    <Chip
                      key={index}
                      label={`${sheet.sheetName}: ${sheet.rows.length} rows`}
                      size="small"
                      color="success"
                      variant="outlined"
                    />
                  ))}
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  Form fields will be auto-filled in 2 seconds...
                </Typography>
              </Alert>
            )}

            {/* Error */}
            {error && (
              <Alert severity="error" icon={<ErrorIcon />} sx={{ borderRadius: '8px' }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {error}
                </Typography>
              </Alert>
            )}

            {/* Instructions */}
            {!file && !parsing && !success && (
              <Alert severity="info" sx={{ borderRadius: '8px' }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
                  How it works:
                </Typography>
                <Typography variant="caption" component="div" sx={{ mb: 0.5 }}>
                  1. Upload your Excel file with meter readings
                </Typography>
                <Typography variant="caption" component="div" sx={{ mb: 0.5 }}>
                  2. System will automatically match column names to form fields
                </Typography>
                <Typography variant="caption" component="div">
                  3. Review and submit the auto-filled data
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
            {parsing ? 'Parsing...' : 'Parse & Fill Form'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
