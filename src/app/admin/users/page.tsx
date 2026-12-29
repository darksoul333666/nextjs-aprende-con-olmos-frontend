"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { Delete, Edit, PersonAdd } from "@mui/icons-material";
import { AdminLayout } from "../../components/AdminLayout/AdminLayout";
import { useAuth } from "../../contexts/AuthContext";
import {
  AdminUser,
  adminService,
  roleLabels,
  UserRole,
} from "../../services/adminService";

const PAGE_SIZE = 20;

const formatDate = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("es-MX", { dateStyle: "medium" }).format(new Date(value))
    : "Nunca";

type FormState = {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  isActive: boolean;
};

const emptyForm: FormState = {
  name: "",
  email: "",
  password: "",
  role: "estudiante",
  isActive: true,
};

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "">("");
  const [statusFilter, setStatusFilter] = useState<"active" | "inactive" | "">("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [userToDelete, setUserToDelete] = useState<AdminUser | null>(null);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const result = await adminService.listUsers({
        search: appliedSearch || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        page: page + 1,
        limit: PAGE_SIZE,
      });
      setUsers(result.users);
      setTotal(result.pagination.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar los usuarios");
    } finally {
      setIsLoading(false);
    }
  }, [appliedSearch, roleFilter, statusFilter, page]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const isSelf = (user: AdminUser) => user._id === currentUser?._id;

  const openCreate = () => {
    setEditingUser(null);
    setForm(emptyForm);
    setFormError("");
    setIsFormOpen(true);
  };

  const openEdit = (user: AdminUser) => {
    setEditingUser(user);
    setForm({
      name: user.name ?? "",
      email: user.email,
      password: "",
      role: user.role,
      isActive: user.isActive,
    });
    setFormError("");
    setIsFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!form.name.trim()) {
      setFormError("El nombre es requerido");
      return;
    }
    if ((!editingUser || form.password) && form.password.length < 6) {
      setFormError("La contraseña debe tener al menos 6 caracteres");
      return;
    }

    setIsSaving(true);
    try {
      if (editingUser) {
        await adminService.updateUser(editingUser._id, {
          name: form.name.trim(),
          role: form.role,
          isActive: form.isActive,
          ...(form.password && { password: form.password }),
        });
        setNotice("Usuario actualizado");
      } else {
        await adminService.createUser({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
        });
        setNotice("Usuario creado");
      }
      setIsFormOpen(false);
      await loadUsers();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setIsSaving(false);
    }
  };

  const toggleActive = async (user: AdminUser) => {
    setError("");
    try {
      await adminService.updateUser(user._id, { isActive: !user.isActive });
      setNotice(user.isActive ? "Cuenta desactivada" : "Cuenta activada");
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar la cuenta");
    }
  };

  const confirmDelete = async () => {
    if (!userToDelete) return;
    setError("");
    try {
      await adminService.deleteUser(userToDelete._id);
      setNotice("Usuario eliminado");
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el usuario");
    } finally {
      setUserToDelete(null);
    }
  };

  return (
    <AdminLayout
      pageKey="admin-users"
      title="Usuarios"
      subtitle="Altas, bajas y cambios de rol de alumnos, maestros y administradores"
      actions={
        <Button variant="contained" startIcon={<PersonAdd />} onClick={openCreate}>
          Nuevo usuario
        </Button>
      }
    >
      <Paper sx={{ p: 2, mb: 2 }}>
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(0);
            setAppliedSearch(search.trim());
          }}
          sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center" }}
        >
          <TextField
            size="small"
            label="Buscar por nombre o correo"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: 260, flex: 1 }}
          />
          <TextField
            select
            size="small"
            label="Rol"
            value={roleFilter}
            onChange={(e) => {
              setPage(0);
              setRoleFilter(e.target.value as UserRole | "");
            }}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value="">Todos</MenuItem>
            {(Object.keys(roleLabels) as UserRole[]).map((role) => (
              <MenuItem key={role} value={role}>
                {roleLabels[role]}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Estado"
            value={statusFilter}
            onChange={(e) => {
              setPage(0);
              setStatusFilter(e.target.value as "active" | "inactive" | "");
            }}
            sx={{ minWidth: 150 }}
          >
            <MenuItem value="">Todos</MenuItem>
            <MenuItem value="active">Activos</MenuItem>
            <MenuItem value="inactive">Desactivados</MenuItem>
          </TextField>
          <Button type="submit" variant="outlined">
            Buscar
          </Button>
        </Box>
      </Paper>

      {notice && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice("")}>
          {notice}
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      <Paper>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Usuario</TableCell>
                <TableCell>Rol</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell>Último acceso</TableCell>
                <TableCell>Alta</TableCell>
                <TableCell align="right">Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={28} />
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                    <Typography color="text.secondary">
                      No hay usuarios con estos filtros.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => (
                  <TableRow key={user._id} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        {user.name || "Sin nombre"}
                        {isSelf(user) && " (tú)"}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {user.email}
                        {user.authProvider === "google" && " · Google"}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={roleLabels[user.role]}
                        color={user.role === "admin" ? "secondary" : user.role === "maestro" ? "primary" : "default"}
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={user.isActive ? "Activo" : "Desactivado"}
                        color={user.isActive ? "success" : "default"}
                      />
                    </TableCell>
                    <TableCell>{formatDate(user.lastLoginAt)}</TableCell>
                    <TableCell>{formatDate(user.createdAt)}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                      {!isSelf(user) && (
                        <Button size="small" onClick={() => toggleActive(user)}>
                          {user.isActive ? "Desactivar" : "Activar"}
                        </Button>
                      )}
                      <Tooltip title="Editar">
                        <IconButton size="small" onClick={() => openEdit(user)} aria-label={`Editar ${user.email}`}>
                          <Edit fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      {!isSelf(user) && (
                        <Tooltip title="Eliminar">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => setUserToDelete(user)}
                            aria-label={`Eliminar ${user.email}`}
                          >
                            <Delete fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div"
          count={total}
          page={page}
          onPageChange={(_e, newPage) => setPage(newPage)}
          rowsPerPage={PAGE_SIZE}
          rowsPerPageOptions={[PAGE_SIZE]}
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
        />
      </Paper>

      {/* Alta / edición */}
      <Dialog open={isFormOpen} onClose={() => !isSaving && setIsFormOpen(false)} fullWidth maxWidth="xs">
        <form onSubmit={handleSave}>
          <DialogTitle>{editingUser ? "Editar usuario" : "Nuevo usuario"}</DialogTitle>
          <DialogContent>
            {formError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {formError}
              </Alert>
            )}
            <TextField
              fullWidth
              label="Nombre"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              sx={{ mt: 1, mb: 2 }}
              autoFocus
              required
            />
            <TextField
              fullWidth
              label="Correo"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              disabled={!!editingUser}
              helperText={editingUser ? "El correo no se puede cambiar" : undefined}
              sx={{ mb: 2 }}
              required
            />
            <TextField
              select
              fullWidth
              label="Rol"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
              disabled={!!editingUser && isSelf(editingUser)}
              helperText={
                form.role === "maestro" && (!editingUser || editingUser.role !== "maestro")
                  ? "Se creará su perfil de maestro; lo completa en \"Mi perfil\""
                  : undefined
              }
              sx={{ mb: 2 }}
            >
              {(Object.keys(roleLabels) as UserRole[]).map((role) => (
                <MenuItem key={role} value={role}>
                  {roleLabels[role]}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              fullWidth
              label={editingUser ? "Nueva contraseña (opcional)" : "Contraseña"}
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              helperText="Mínimo 6 caracteres"
              required={!editingUser}
              sx={{ mb: 1 }}
            />
            {editingUser && !isSelf(editingUser) && (
              <FormControlLabel
                control={
                  <Switch
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  />
                }
                label="Cuenta activa"
              />
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setIsFormOpen(false)} disabled={isSaving}>
              Cancelar
            </Button>
            <Button type="submit" variant="contained" disabled={isSaving}>
              {isSaving ? <CircularProgress size={20} color="inherit" /> : "Guardar"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Confirmación de baja */}
      <Dialog open={!!userToDelete} onClose={() => setUserToDelete(null)}>
        <DialogTitle>¿Eliminar a {userToDelete?.email}?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            La cuenta se borra de forma permanente. Solo se puede eliminar a quien no tiene
            compras ni cursos; en los demás casos, desactiva la cuenta.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUserToDelete(null)}>Cancelar</Button>
          <Button color="error" variant="contained" onClick={confirmDelete}>
            Eliminar
          </Button>
        </DialogActions>
      </Dialog>
    </AdminLayout>
  );
}
