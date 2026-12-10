import { Chip } from '@mui/material'

const STATUS_CONFIG: Record<string, { label: string; color: 'default' | 'success' | 'warning' | 'error' | 'info' | 'primary' }> = {
  NORMAL:      { label: 'Normal',      color: 'success' },
  LOW:         { label: 'Low',         color: 'warning' },
  CRITICAL:    { label: 'Critical',    color: 'error'   },
  GREEN:       { label: 'Normal',      color: 'success' },
  AMBER:       { label: 'Warning',     color: 'warning' },
  RED:         { label: 'Critical',    color: 'error'   },
  OPEN:        { label: 'Open',        color: 'info'    },
  IN_PROGRESS: { label: 'In Progress', color: 'primary' },
  COMPLETED:   { label: 'Completed',   color: 'success' },
  CANCELLED:   { label: 'Cancelled',   color: 'default' },
  CLOSED:      { label: 'Closed',      color: 'success' },
  LOW_SEV:     { label: 'Low',         color: 'default' },
  MEDIUM:      { label: 'Medium',      color: 'info'    },
  HIGH:        { label: 'High',        color: 'warning' },
  CRITICAL_SEV:{ label: 'Critical',    color: 'error'   },
  FAULT:       { label: 'Fault',       color: 'warning' },
  BREAKDOWN:   { label: 'Breakdown',   color: 'error'   },
  MAINTENANCE: { label: 'Maintenance', color: 'info'    },
}

interface StatusBadgeProps {
  status: string
  size?: 'small' | 'medium'
}

export function StatusBadge({ status, size = 'small' }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? { label: status, color: 'default' as const }
  return (
    <Chip label={config.label} color={config.color} size={size} sx={{ fontWeight: 600 }} />
  )
}
