import { Box, Breadcrumbs, Link, Stack, Typography } from '@mui/material'
import NavigateNextIcon from '@mui/icons-material/NavigateNext'
import type { ReactNode } from 'react'

interface BreadcrumbItem {
  label: string
  href?: string
}

interface PageHeaderProps {
  title: string
  subtitle?: string
  breadcrumbs?: BreadcrumbItem[]
  actions?: ReactNode
}

export function PageHeader({ title, subtitle, breadcrumbs, actions }: PageHeaderProps) {
  return (
    <Box sx={{ mb: 3, position: 'relative', pl: 2.25, '&::before': {
      content: '""', position: 'absolute', left: 0, top: 27, bottom: 2, width: 5,
      borderRadius: 5, background: 'linear-gradient(180deg, #0b63ce, #00a6a6)',
    } }}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Breadcrumbs
          separator={<NavigateNextIcon fontSize="small" />}
          sx={{ mb: 1 }}
        >
          {breadcrumbs.map((crumb, i) =>
            crumb.href && i < breadcrumbs.length - 1 ? (
              <Link key={i} href={crumb.href} underline="hover" color="text.secondary" variant="caption">
                {crumb.label}
              </Link>
            ) : (
              <Typography key={i} variant="caption" color={i === breadcrumbs.length - 1 ? 'text.primary' : 'text.secondary'}>
                {crumb.label}
              </Typography>
            ),
          )}
        </Breadcrumbs>
      )}
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 850, fontSize: { xs: '1.35rem', md: '1.75rem' } }}>{title}</Typography>
          {subtitle && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{subtitle}</Typography>
          )}
        </Box>
        {actions && <Box>{actions}</Box>}
      </Stack>
    </Box>
  )
}
