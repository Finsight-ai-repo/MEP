import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined'
import DashboardOutlined from '@mui/icons-material/DashboardOutlined'
import BoltOutlined from '@mui/icons-material/BoltOutlined'
import WaterDropOutlined from '@mui/icons-material/WaterDropOutlined'
import BatteryChargingFullOutlined from '@mui/icons-material/BatteryChargingFullOutlined'
import MemoryOutlined from '@mui/icons-material/MemoryOutlined'
import BuildOutlined from '@mui/icons-material/BuildOutlined'
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined'
import AssessmentOutlined from '@mui/icons-material/AssessmentOutlined'
import PeopleOutlined from '@mui/icons-material/PeopleOutlined'
import LightModeOutlined from '@mui/icons-material/LightModeOutlined'
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined'
import HistoryOutlined from '@mui/icons-material/HistoryOutlined'
import { Box, Collapse, Divider, IconButton, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import type { PropsWithChildren } from 'react'
import { NavLink } from 'react-router-dom'
import { GlobalFilterBar } from '../shared/components/GlobalFilterBar'

const NAV_GROUPS = [
  {
    label: 'Main',
    items: [
      { label: 'Dashboard',    path: '/dashboard', icon: DashboardOutlined },
    ],
  },
  {
    label: 'Data Entry',
    items: [
      { label: 'Daily Entry',  path: '/entry',     icon: EditNoteOutlined },
    ],
  },
  {
    label: 'Analytics',
    items: [
      { label: 'Reports',      path: '/reports',   icon: AssessmentOutlined },
    ],
  },
  {
    label: 'Admin',
    items: [
      { label: 'Users',        path: '/settings/users', icon: PeopleOutlined },
    ],
  },
]

const HISTORY_ITEMS = [
  { label: 'UPS',        path: '/ups',       icon: BatteryChargingFullOutlined },
  { label: 'Power',      path: '/power',     icon: BoltOutlined },
  { label: 'Water',      path: '/water',     icon: WaterDropOutlined },
  { label: 'Tanks',      path: '/tanks',     icon: WaterDropOutlined },
  { label: 'Equipment',  path: '/equipment', icon: MemoryOutlined },
  { label: 'Works',      path: '/works',     icon: BuildOutlined },
  { label: 'Incidents',  path: '/incidents', icon: WarningAmberOutlined },
]

type AppShellProps = PropsWithChildren<{
  darkMode: boolean
  onToggleTheme: () => void
}>

export function AppShell({ children, darkMode, onToggleTheme }: AppShellProps) {
  const [historyOpen, setHistoryOpen] = useState(false)

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '260px 1fr' }, minHeight: '100vh' }}>
      {/* Sidebar */}
      <Box
        component="aside"
        sx={{
          borderRight: '1px solid rgba(15, 45, 75, 0.08)',
          p: 2.5,
          display: { xs: 'none', md: 'flex' },
          color: '#4a5d73',
          background: '#ffffff',
          flexDirection: 'column',
          height: '100vh',
          position: 'sticky',
          top: 0,
          overflow: 'auto',
          boxShadow: '2px 0 12px rgba(15, 45, 75, 0.05)',
          zIndex: 2,
        }}
      >
        {/* Logo */}
        <Stack direction="row" spacing={1.5} sx={{ mb: 4, alignItems: 'center', px: 0.5 }}>
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #0b63ce 0%, #0a54b0 100%)',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
              fontWeight: 900,
              fontSize: 18,
              boxShadow: '0 8px 24px rgba(11, 99, 206, 0.25)',
              letterSpacing: -0.5,
            }}
          >
            M
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 800, lineHeight: 1.1, color: '#0b1b2e', letterSpacing: -0.3, fontSize: '0.95rem' }}>
              MEP
            </Typography>
            <Typography variant="caption" sx={{ color: '#8496aa', fontWeight: 600, fontSize: '0.7rem' }}>
              Operations
            </Typography>
          </Box>
        </Stack>

        {/* Nav Groups */}
        <Stack spacing={3} sx={{ flex: 1 }}>
          {NAV_GROUPS.map(group => (
            <Box key={group.label}>
              <Typography
                variant="caption"
                sx={{
                  color: '#8496aa',
                  fontWeight: 700,
                  letterSpacing: 0.8,
                  textTransform: 'uppercase',
                  px: 1.5,
                  mb: 1,
                  display: 'block',
                  fontSize: '0.65rem',
                }}
              >
                {group.label}
              </Typography>
              <Stack spacing={0.75}>
                {group.items.map(({ label, path, icon: Icon }) => (
                  <Box
                    key={path}
                    component={NavLink}
                    to={path}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5,
                      px: 1.5,
                      py: 1,
                      borderRadius: '8px',
                      color: '#4a5d73',
                      textDecoration: 'none',
                      fontSize: '0.875rem',
                      fontWeight: 500,
                      transition: 'all 0.2s ease',
                      '&.active': {
                        background: 'linear-gradient(90deg, rgba(11, 99, 206, 0.08), rgba(11, 99, 206, 0.04))',
                        color: '#0b63ce',
                        fontWeight: 700,
                        borderLeft: '3px solid #0b63ce',
                        paddingLeft: '12px',
                      },
                      '&:hover:not(.active)': {
                        bgcolor: 'rgba(11, 99, 206, 0.04)',
                        color: '#0b1b2e',
                      },
                    }}
                  >
                    <Icon sx={{ fontSize: 18, opacity: 0.7 }} />
                    {label}
                  </Box>
                ))}
              </Stack>
            </Box>
          ))}
        </Stack>

        {/* View History collapsible */}
        <Divider sx={{ my: 2, borderColor: 'rgba(15, 45, 75, 0.08)' }} />
        <Box
          onClick={() => setHistoryOpen(v => !v)}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            px: 1.5,
            py: 0.75,
            cursor: 'pointer',
            borderRadius: '8px',
            color: '#8496aa',
            fontSize: '0.78rem',
            fontWeight: 600,
            transition: 'all 0.2s ease',
            '&:hover': {
              bgcolor: 'rgba(11, 99, 206, 0.04)',
              color: '#0b63ce',
            },
          }}
        >
          <HistoryOutlined sx={{ fontSize: 16 }} />
          <Typography variant="caption" sx={{ fontWeight: 700, flex: 1, fontSize: '0.78rem' }}>
            View History
          </Typography>
          <Typography variant="caption" sx={{ fontSize: '0.7rem' }}>
            {historyOpen ? '▲' : '▼'}
          </Typography>
        </Box>
        <Collapse in={historyOpen}>
          <Stack spacing={0.5} sx={{ pl: 1, mt: 1 }}>
            {HISTORY_ITEMS.map(({ label, path, icon: Icon }) => (
              <Box
                key={path}
                component={NavLink}
                to={path}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  px: 1.5,
                  py: 0.75,
                  borderRadius: '8px',
                  color: '#8496aa',
                  textDecoration: 'none',
                  fontSize: '0.8rem',
                  fontWeight: 500,
                  transition: 'all 0.2s ease',
                  '&.active': {
                    color: '#0b63ce',
                    fontWeight: 700,
                    bgcolor: 'rgba(11, 99, 206, 0.06)',
                  },
                  '&:hover:not(.active)': {
                    bgcolor: 'rgba(11, 99, 206, 0.04)',
                    color: '#0b1b2e',
                  },
                }}
              >
                <Icon sx={{ fontSize: 16, opacity: 0.6 }} />
                {label}
              </Box>
            ))}
          </Stack>
        </Collapse>

        <Divider sx={{ my: 2, borderColor: 'rgba(15, 45, 75, 0.08)' }} />
        <Stack direction="row" spacing={1} sx={{ px: 1, alignItems: 'center' }}>
          <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: '#35d39a', boxShadow: '0 0 9px rgba(53, 211, 154, 0.4)' }} />
          <Typography variant="caption" sx={{ color: '#8496aa', fontSize: '0.7rem', fontWeight: 600 }}>
            MEP v1.0 · Online
          </Typography>
        </Stack>
      </Box>

      {/* Main content area */}
      <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
        {/* Top Header */}
        <Box
          component="header"
          sx={{
            height: 64,
            borderBottom: '1px solid rgba(15, 45, 75, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            px: { xs: 2, md: 4 },
            bgcolor: 'background.paper',
            flexShrink: 0,
            backdropFilter: 'blur(16px)',
            position: 'sticky',
            top: 0,
            zIndex: 10,
            boxShadow: '0 2px 12px rgba(15, 45, 75, 0.04)',
          }}
        >
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: 'success.main', boxShadow: '0 0 10px rgba(23,155,104,.55)' }} />
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 800, lineHeight: 1.15, color: '#0b1b2e' }}>
                MEP Operations
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                Mechanical · Electrical · Plumbing
              </Typography>
            </Box>
          </Stack>
          <IconButton aria-label="Toggle color mode" size="small" onClick={onToggleTheme}>
            {darkMode ? <LightModeOutlined fontSize="small" /> : <DarkModeOutlined fontSize="small" />}
          </IconButton>
        </Box>

        {/* Global Filter Bar */}
        <GlobalFilterBar />

        {/* Page Content */}
        <Box component="main" sx={{ p: { xs: 2, md: 3.5 }, flex: 1, maxWidth: 1680, mx: 'auto', width: '100%' }}>
          {children}
        </Box>
      </Box>
    </Box>
  )
}
