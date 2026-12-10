import type { ReactNode } from 'react'
import { Box, Typography, Button, Stack, Paper } from '@mui/material'
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import { useFilterStore } from '../stores/filter.store'
import { useSites } from '../api/hooks'

interface Props {
  children: ReactNode
}

/**
 * Wraps any data-entry page.
 * If no site is selected in the global filter, renders a prompt instead of the page.
 * Once a site is chosen the real page renders normally.
 */
export function SiteRequired({ children }: Props) {
  const { siteId, setSiteId } = useFilterStore()
  const { data: sites = [] } = useSites(true)

  // Site already selected — render the page as normal
  if (siteId) return <>{children}</>

  // No site selected — show friendly prompt
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '60vh',
        gap: 3,
        px: 2,
      }}
    >
      {/* Animated arrow pointing up toward the filter bar */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 0.5,
          animation: 'bounce 1.4s ease-in-out infinite',
          '@keyframes bounce': {
            '0%, 100%': { transform: 'translateY(0)' },
            '50%':       { transform: 'translateY(-10px)' },
          },
        }}
      >
        <ArrowUpwardIcon sx={{ fontSize: 36, color: 'primary.main' }} />
      </Box>

      <Paper
        elevation={0}
        sx={{
          border: '2px dashed',
          borderColor: 'primary.main',
          borderRadius: 3,
          px: 5,
          py: 4,
          textAlign: 'center',
          maxWidth: 480,
          bgcolor: 'background.paper',
        }}
      >
        <LocationOnOutlinedIcon sx={{ fontSize: 48, color: 'primary.main', mb: 1 }} />

        <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
          Select a Site to Continue
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          This page shows data for a single site. Use the{' '}
          <strong>Site filter</strong> in the bar above to pick a site,
          then you can view and enter records.
        </Typography>

        {/* Quick-pick buttons for each site */}
        <Stack direction="row" spacing={1} sx={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          {sites.map((s) => (
            <Button
              key={s.siteId}
              variant="contained"
              size="medium"
              onClick={() => setSiteId(s.siteId)}
              sx={{ fontWeight: 700, minWidth: 110 }}
            >
              {s.siteCode}
            </Button>
          ))}
        </Stack>
      </Paper>
    </Box>
  )
}
