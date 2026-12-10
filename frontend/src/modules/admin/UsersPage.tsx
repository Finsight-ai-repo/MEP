import { useState } from 'react'
import {
  Box, Button, Card, CardHeader, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, Divider, FormControl, InputLabel, MenuItem, OutlinedInput,
  Select, Stack, TextField,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import { useForm, Controller } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { PageHeader } from '../../shared/components/PageHeader'
import { LoadingState } from '../../shared/components/LoadingState'
import { useUsers, useRoles } from '../../shared/api/hooks'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '../../shared/api/client'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import 'ag-grid-community/styles/ag-grid.css'
import 'ag-grid-community/styles/ag-theme-material.css'
import type { User } from '../../shared/types/api.types'

const userSchema = z.object({
  username:  z.string().min(3).max(60),
  email:     z.string().email(),
  password:  z.string().min(8).max(100).optional(),
  fullName:  z.string().min(1).max(140),
  isActive:  z.boolean().default(true),
  roleNames: z.array(z.string()),
})
type UserForm = z.infer<typeof userSchema>

export function UsersPage() {
  const [openDialog, setOpenDialog] = useState(false)
  const [editUser, setEditUser]     = useState<User | null>(null)
  const { data: users = [], isLoading } = useUsers()
  const { data: roles = [] }            = useRoles()
  const qc = useQueryClient()

  const createUser = useMutation({
    mutationFn: (data: UserForm) => apiClient.post('/users', data).then(r => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); setOpenDialog(false); reset() },
  })
  const updateUser = useMutation({
    mutationFn: ({ userId, ...data }: UserForm & { userId: string }) =>
      apiClient.patch(`/users/${userId}`, data).then(r => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); setOpenDialog(false); reset() },
  })

  const { register, handleSubmit, control, reset, setValue, formState: { errors } } = useForm<UserForm>({
    resolver: zodResolver(userSchema),
    defaultValues: { roleNames: [], isActive: true },
  })

  const onSubmit = async (data: UserForm) => {
    if (editUser) {
      await updateUser.mutateAsync({ ...data, userId: editUser.userId })
    } else {
      await createUser.mutateAsync(data)
    }
  }

  const openEdit = (user: User) => {
    setEditUser(user)
    setValue('username', user.username)
    setValue('email', user.email)
    setValue('fullName', user.fullName)
    setValue('isActive', user.isActive)
    setValue('roleNames', user.roles)
    setOpenDialog(true)
  }

  const colDefs: ColDef[] = [
    { field: 'username',    headerName: 'Username',    width: 140 },
    { field: 'fullName',    headerName: 'Full Name',   flex: 1 },
    { field: 'email',       headerName: 'Email',       flex: 1 },
    { field: 'roles',       headerName: 'Roles',       width: 200,
      cellRenderer: (p: ICellRendererParams) => (
        <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap' }}>
          {(p.value as string[]).map((r: string) => (
            <Chip key={r} label={r} size="small" color={r === 'ADMIN' ? 'error' : 'default'} />
          ))}
        </Stack>
      ),
    },
    { field: 'isActive',    headerName: 'Active',      width: 90,
      cellRenderer: (p: ICellRendererParams) => (
        <Chip size="small" label={p.value ? 'Active' : 'Inactive'} color={p.value ? 'success' : 'default'} />
      ),
    },
    { field: 'lastLoginAt', headerName: 'Last Login',  width: 160,
      valueFormatter: p => p.value ? new Date(p.value).toLocaleString() : '—',
    },
    {
      headerName: 'Actions', width: 90, sortable: false, filter: false,
      cellRenderer: (p: ICellRendererParams<User>) => (
        <Button size="small" onClick={() => openEdit(p.data!)}>Edit</Button>
      ),
    },
  ]

  return (
    <Box>
      <PageHeader
        title="User Management"
        subtitle="Manage system users and role assignments"
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Settings' }, { label: 'Users' }]}
        actions={
          <Button variant="contained" startIcon={<AddIcon />}
            onClick={() => { reset(); setEditUser(null); setOpenDialog(true) }}>
            Add User
          </Button>
        }
      />

      <Card>
        <CardHeader title="Users" slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 } }}
          subheader={`${users.length} users registered`} />
        <Divider />
        <Box className="ag-theme-material" sx={{ height: 500, '& .ag-root-wrapper': { border: 'none' } }}>
          {isLoading ? <LoadingState /> : (
            <AgGridReact
              rowData={users}
              columnDefs={colDefs}
              defaultColDef={{ resizable: true, sortable: true, filter: true }}
              pagination paginationPageSize={20}
              domLayout="normal"
            />
          )}
        </Box>
      </Card>

      <Dialog open={openDialog} onClose={() => { reset(); setEditUser(null); setOpenDialog(false) }} maxWidth="sm" fullWidth>
        <DialogTitle>{editUser ? `Edit: ${editUser.username}` : 'Create New User'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <Stack direction="row" spacing={2}>
              <TextField label="Username" fullWidth error={!!errors.username} helperText={errors.username?.message}
                disabled={!!editUser} {...register('username')} />
              <TextField label="Full Name" fullWidth error={!!errors.fullName} helperText={errors.fullName?.message}
                {...register('fullName')} />
            </Stack>
            <TextField label="Email" fullWidth error={!!errors.email} helperText={errors.email?.message}
              {...register('email')} />
            {!editUser && (
              <TextField label="Password" type="password" fullWidth
                error={!!errors.password} helperText={errors.password?.message}
                {...register('password')} />
            )}
            <FormControl fullWidth>
              <InputLabel>Roles</InputLabel>
              <Controller name="roleNames" control={control} render={({ field }) => (
                <Select
                  multiple label="Roles" {...field}
                  input={<OutlinedInput label="Roles" />}
                  renderValue={(selected) => (
                    <Stack direction="row" spacing={0.5}>
                      {(selected as string[]).map(r => <Chip key={r} label={r} size="small" />)}
                    </Stack>
                  )}
                >
                  {roles.map(r => <MenuItem key={r.name} value={r.name}>{r.name}</MenuItem>)}
                </Select>
              )} />
            </FormControl>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { reset(); setEditUser(null); setOpenDialog(false) }}>Cancel</Button>
          <Button variant="contained" onClick={handleSubmit(onSubmit)}
            disabled={createUser.isPending || updateUser.isPending}>
            {createUser.isPending || updateUser.isPending ? 'Saving...' : editUser ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
