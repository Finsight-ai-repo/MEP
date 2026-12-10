import { useMemo, useState } from 'react'
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './app/AppShell'
import { DashboardPage } from './modules/dashboard/DashboardPage'
import { UpsPage } from './modules/ups/UpsPage'
import { PowerPage } from './modules/power/PowerPage'
import { WaterPage } from './modules/water/WaterPage'
import { TanksPage } from './modules/tanks/TanksPage'
import { EquipmentPage } from './modules/equipment/EquipmentPage'
import { WorksPage } from './modules/works/WorksPage'
import { IncidentsPage } from './modules/incidents/IncidentsPage'
import { ReportsPage } from './modules/reports/ReportsPage'
import { UsersPage } from './modules/admin/UsersPage'
import { SiteRequired } from './shared/components/SiteRequired'
import { DailyEntryPage } from './modules/entry/DailyEntryPage'

function App() {
  const [darkMode, setDarkMode] = useState(false)

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: darkMode ? 'dark' : 'light',
          primary: { main: '#0b63ce', light: '#4b93e8', dark: '#07458f' },
          secondary: { main: '#00a6a6', light: '#55d7d4', dark: '#007575' },
          success: { main: '#179b68' },
          warning: { main: '#e59218' },
          error: { main: '#d64545' },
          background: darkMode
            ? { default: '#07111f', paper: '#0e1b2d' }
            : { default: '#f2f6fb', paper: '#ffffff' },
          divider: darkMode ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 45, 75, 0.10)',
        },

        shape: { borderRadius: 8 },
        typography: {
          fontFamily: 'Inter, Segoe UI, sans-serif',
          h4: { fontWeight: 800, letterSpacing: '-0.035em' },
          h5: { fontWeight: 800, letterSpacing: '-0.025em' },
          h6: { fontWeight: 750, letterSpacing: '-0.015em' },
          button: { fontWeight: 700, textTransform: 'none' },
        },
        components: {
          MuiCssBaseline: {
            styleOverrides: {
              body: {
                backgroundImage: darkMode
                  ? 'radial-gradient(circle at 85% 0%, rgba(11,99,206,.16), transparent 30%)'
                  : 'radial-gradient(circle at 85% 0%, rgba(11,99,206,.09), transparent 28%)',
                backgroundAttachment: 'fixed',
              },
            },
          },
          MuiCard: {
            styleOverrides: {
              root: {
                backgroundImage: 'none',
                border: `1px solid ${darkMode ? 'rgba(148,163,184,.14)' : 'rgba(15,45,75,.08)'}`,
                boxShadow: darkMode ? '0 14px 35px rgba(0,0,0,.20)' : '0 10px 30px rgba(32,65,105,.08)',
                borderRadius: '12px',
              },
            },
          },
          MuiCardHeader: { styleOverrides: { root: { paddingBottom: 14 } } },




          MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: '8px' } } },
          MuiButtonGroup: { styleOverrides: { root: { borderRadius: '8px', overflow: 'hidden' } } },
          MuiChip: { styleOverrides: { root: { fontWeight: 650, borderRadius: '8px' } } },
          MuiOutlinedInput: { styleOverrides: { root: { borderRadius: '6px' } } },
          MuiAlert: { styleOverrides: { root: { borderRadius: '8px' } } },
          MuiLinearProgress: { styleOverrides: { root: { borderRadius: '4px' } } },
          MuiTableHead: { styleOverrides: { root: { backgroundColor: darkMode ? '#122238' : '#f4f8fc' } } },
        },
      }),
    [darkMode],
  )

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AppShell darkMode={darkMode} onToggleTheme={() => setDarkMode(v => !v)}>
        <Routes>
          {/* Read-only / cross-site pages */}
          <Route path="/dashboard"      element={<DashboardPage />} />
          <Route path="/reports"        element={<ReportsPage />} />
          <Route path="/settings/users" element={<UsersPage />} />

          {/* Unified daily entry — all sites, all modules, one page */}
          <Route path="/entry" element={<DailyEntryPage />} />

          {/* Keep old individual pages accessible for view/history */}
          <Route path="/ups"       element={<SiteRequired><UpsPage /></SiteRequired>} />
          <Route path="/power"     element={<SiteRequired><PowerPage /></SiteRequired>} />
          <Route path="/water"     element={<SiteRequired><WaterPage /></SiteRequired>} />
          <Route path="/tanks"     element={<SiteRequired><TanksPage /></SiteRequired>} />
          <Route path="/equipment" element={<SiteRequired><EquipmentPage /></SiteRequired>} />
          <Route path="/works"     element={<SiteRequired><WorksPage /></SiteRequired>} />
          <Route path="/incidents" element={<SiteRequired><IncidentsPage /></SiteRequired>} />

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AppShell>
    </ThemeProvider>
  )
}

export default App
