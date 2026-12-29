"use client";

import React, { useState, useEffect } from "react";
import {
  Container,
  Typography,
  Box,
  Paper,
  TextField,
  Button,
  Card,
  CardContent,
  Chip,
  IconButton,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Alert,
  CircularProgress,
  Avatar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import {
  Save,
  Edit,
  Delete,
  Add,
  Email,
  WhatsApp,
  Instagram,
  Facebook,
  ArrowBack,
  Visibility,
  PhotoCamera,
} from "@mui/icons-material";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import {
  teacherService,
  Teacher,
  UpdateTeacherRequest,
} from "../../services/teacherService";
import { Navbar } from "../../components/Navigation/Navbar";

export default function EditTeacherPage() {
  const router = useRouter();
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [newExpertise, setNewExpertise] = useState("");
  const [newEducation, setNewEducation] = useState("");
  const [newAchievement, setNewAchievement] = useState("");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [dialogType, setDialogType] = useState<
    "expertise" | "education" | "achievement"
  >("expertise");

  const [formData, setFormData] = useState<UpdateTeacherRequest>({
    name: "",
    title: "",
    bio: "",
    expertise: [],
    experience: "",
    education: [],
    contact: {
      whatsapp: "",
      email: "",
      instagram: "",
      facebook: "",
    },
    achievements: [],
  });

  useEffect(() => {
    const fetchTeacherData = async () => {
      try {
        setIsLoading(true);
        // Obtener perfil del maestro (solo maestros)
        const teacherData = await teacherService.getTeacherProfile();
        setTeacher(teacherData);
        setFormData({
          name: teacherData.name,
          title: teacherData.title,
          bio: teacherData.bio,
          expertise: teacherData.expertise,
          experience: teacherData.experience,
          education: teacherData.education,
          contact: teacherData.contact,
          achievements: teacherData.achievements,
        });
      } catch {
        setError("No se pudo cargar la información del maestro");
      } finally {
        setIsLoading(false);
      }
    };

    fetchTeacherData();
  }, []);

  const handleInputChange =
    (field: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setFormData((prev) => ({
        ...prev,
        [field]: e.target.value,
      }));
    };

  const handleContactChange =
    (field: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setFormData((prev) => ({
        ...prev,
        contact: {
          ...prev.contact!,
          [field]: e.target.value,
        },
      }));
    };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("La foto debe ser JPG, PNG o WebP");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("La foto no debe pesar más de 5 MB");
      return;
    }

    try {
      setIsUploadingPhoto(true);
      setError("");
      setSuccess("");
      const updatedTeacher = await teacherService.uploadPhoto(file);
      setTeacher(updatedTeacher);
      setSuccess("Foto actualizada");
    } catch (uploadError) {
      setError(
        uploadError instanceof Error && uploadError.message
          ? uploadError.message
          : "No se pudo subir la foto",
      );
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      setError("");
      setSuccess("");

      const updatedTeacher = await teacherService.updateTeacher(formData);
      setTeacher(updatedTeacher);
      setEditMode(false);
      setSuccess("Información actualizada correctamente");
    } catch {
      setError("Error al actualizar la información");
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddItem = () => {
    if (!newExpertise && !newEducation && !newAchievement) return;

    setFormData((prev) => {
      const updated = { ...prev };

      switch (dialogType) {
        case "expertise":
          if (newExpertise.trim()) {
            updated.expertise = [
              ...(updated.expertise || []),
              newExpertise.trim(),
            ];
          }
          break;
        case "education":
          if (newEducation.trim()) {
            updated.education = [
              ...(updated.education || []),
              newEducation.trim(),
            ];
          }
          break;
        case "achievement":
          if (newAchievement.trim()) {
            updated.achievements = [
              ...(updated.achievements || []),
              newAchievement.trim(),
            ];
          }
          break;
      }

      return updated;
    });

    setNewExpertise("");
    setNewEducation("");
    setNewAchievement("");
    setShowAddDialog(false);
  };

  const handleRemoveItem = (
    type: "expertise" | "education" | "achievement",
    index: number,
  ) => {
    setFormData((prev) => {
      const updated = { ...prev };

      switch (type) {
        case "expertise":
          updated.expertise = updated.expertise?.filter((_, i) => i !== index);
          break;
        case "education":
          updated.education = updated.education?.filter((_, i) => i !== index);
          break;
        case "achievement":
          updated.achievements = updated.achievements?.filter(
            (_, i) => i !== index,
          );
          break;
      }

      return updated;
    });
  };

  const openAddDialog = (type: "expertise" | "education" | "achievement") => {
    setDialogType(type);
    setShowAddDialog(true);
  };

  if (isLoading) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          backgroundColor: "#f8f9fa",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <CircularProgress size={60} />
      </Box>
    );
  }

  if (!teacher) {
    return (
      <Box sx={{ minHeight: "100vh", backgroundColor: "#f8f9fa" }}>
        <Navbar currentPage="teacher" />
        <Container maxWidth="lg" sx={{ py: 4 }}>
          <Paper sx={{ p: 6, textAlign: "center" }}>
            <Typography variant="h5" color="text.secondary">
              No se pudo cargar la información del maestro.
            </Typography>
          </Paper>
        </Container>
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: "100vh", backgroundColor: "#f8f9fa" }}>
      <Navbar currentPage="teacher" />

      <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 }, px: { xs: 2, md: 3 } }}>
        {/* Header */}
        <Box
          sx={{
            mb: 4,
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            alignItems: { xs: "stretch", sm: "center" },
            gap: 2,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 2, flex: 1 }}>
            <IconButton onClick={() => router.push("/teacher")}>
              <ArrowBack />
            </IconButton>
            <Typography
              variant="h3"
              component="h1"
              sx={{
                fontWeight: 700,
                flex: 1,
                fontSize: { xs: "1.5rem", sm: "2rem", md: "3rem" },
              }}
            >
              Editar Perfil del Maestro
            </Typography>
          </Box>
          <Button
            variant="outlined"
            startIcon={<Visibility />}
            onClick={() => router.push("/teacher")}
          >
            Ver como Estudiante
          </Button>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {success && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {success}
          </Alert>
        )}

        {/* Foto de perfil */}
        <Paper
          sx={{
            p: 3,
            mb: 4,
            display: "flex",
            alignItems: "center",
            gap: 3,
            flexWrap: "wrap",
          }}
        >
          <Avatar
            src={teacher?.photo || undefined}
            alt={teacher?.name || "Foto del maestro"}
            sx={{ width: 96, height: 96 }}
          />
          <Box sx={{ flex: 1, minWidth: 200 }}>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              Foto de perfil
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Es la que ven los alumnos en tu perfil. JPG, PNG o WebP, hasta 5
              MB. De preferencia cuadrada.
            </Typography>
          </Box>
          <Button
            component="label"
            variant="outlined"
            startIcon={
              isUploadingPhoto ? (
                <CircularProgress size={18} />
              ) : (
                <PhotoCamera />
              )
            }
            disabled={isUploadingPhoto}
          >
            {isUploadingPhoto ? "Subiendo..." : "Cambiar foto"}
            <input
              hidden
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoChange}
            />
          </Button>
        </Paper>

        <Box display="flex" flexDirection={{ xs: "column", md: "row" }} gap={4}>
          {/* Información Básica */}
          <Box flex={2}>
            <Paper sx={{ p: 4, mb: 4 }}>
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  mb: 3,
                }}
              >
                <Typography
                  variant="h5"
                  component="h2"
                  sx={{ fontWeight: 600 }}
                >
                  Información Básica
                </Typography>
                <Button
                  variant={editMode ? "outlined" : "contained"}
                  startIcon={editMode ? <Save /> : <Edit />}
                  onClick={editMode ? handleSave : () => setEditMode(true)}
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <CircularProgress size={20} />
                  ) : editMode ? (
                    "Guardar"
                  ) : (
                    "Editar"
                  )}
                </Button>
              </Box>

              <Box
                display="flex"
                flexDirection={{ xs: "column", sm: "row" }}
                gap={3}
                flexWrap="wrap"
              >
                <Box flex={1} minWidth={300}>
                  <TextField
                    fullWidth
                    label="Nombre Completo"
                    value={formData.name}
                    onChange={handleInputChange("name")}
                    disabled={!editMode}
                  />
                </Box>
                <Box flex={1} minWidth={300}>
                  <TextField
                    fullWidth
                    label="Título Profesional"
                    value={formData.title}
                    onChange={handleInputChange("title")}
                    disabled={!editMode}
                  />
                </Box>
                <Box flex={1} minWidth="100%">
                  <TextField
                    fullWidth
                    multiline
                    rows={4}
                    label="Biografía"
                    value={formData.bio}
                    onChange={handleInputChange("bio")}
                    disabled={!editMode}
                  />
                </Box>
                <Box flex={1} minWidth="100%">
                  <TextField
                    fullWidth
                    multiline
                    rows={3}
                    label="Experiencia Profesional"
                    value={formData.experience}
                    onChange={handleInputChange("experience")}
                    disabled={!editMode}
                  />
                </Box>
              </Box>
            </Paper>

            {/* Información de Contacto */}
            <Paper sx={{ p: 4, mb: 4 }}>
              <Typography
                variant="h5"
                component="h2"
                sx={{ fontWeight: 600, mb: 3 }}
              >
                Información de Contacto
              </Typography>

              <Box
                display="flex"
                flexDirection={{ xs: "column", sm: "row" }}
                gap={3}
                flexWrap="wrap"
              >
                <Box flex={1} minWidth={300}>
                  <TextField
                    fullWidth
                    label="WhatsApp"
                    value={formData.contact?.whatsapp || ""}
                    onChange={handleContactChange("whatsapp")}
                    disabled={!editMode}
                    InputProps={{
                      startAdornment: (
                        <WhatsApp sx={{ mr: 1, color: "text.secondary" }} />
                      ),
                    }}
                  />
                </Box>
                <Box flex={1} minWidth={300}>
                  <TextField
                    fullWidth
                    label="Email"
                    type="email"
                    value={formData.contact?.email || ""}
                    onChange={handleContactChange("email")}
                    disabled={!editMode}
                    InputProps={{
                      startAdornment: (
                        <Email sx={{ mr: 1, color: "text.secondary" }} />
                      ),
                    }}
                  />
                </Box>
                <Box flex={1} minWidth={300}>
                  <TextField
                    fullWidth
                    label="Instagram"
                    value={formData.contact?.instagram || ""}
                    onChange={handleContactChange("instagram")}
                    disabled={!editMode}
                    InputProps={{
                      startAdornment: (
                        <Instagram sx={{ mr: 1, color: "text.secondary" }} />
                      ),
                    }}
                  />
                </Box>
                <Box flex={1} minWidth={300}>
                  <TextField
                    fullWidth
                    label="Facebook"
                    value={formData.contact?.facebook || ""}
                    onChange={handleContactChange("facebook")}
                    disabled={!editMode}
                    InputProps={{
                      startAdornment: (
                        <Facebook sx={{ mr: 1, color: "text.secondary" }} />
                      ),
                    }}
                  />
                </Box>
              </Box>
            </Paper>
          </Box>

          {/* Columna Derecha */}
          <Box flex={1}>
            {/* Áreas de Experticia */}
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    mb: 2,
                  }}
                >
                  <Typography
                    variant="h6"
                    component="h3"
                    sx={{ fontWeight: 600 }}
                  >
                    Áreas de Experticia
                  </Typography>
                  {editMode && (
                    <IconButton
                      size="small"
                      onClick={() => openAddDialog("expertise")}
                    >
                      <Add />
                    </IconButton>
                  )}
                </Box>
                <Box display="flex" flexWrap="wrap" gap={1}>
                  {formData.expertise?.map((skill, index) => (
                    <Chip
                      key={index}
                      label={skill}
                      color="primary"
                      variant="outlined"
                      onDelete={
                        editMode
                          ? () => handleRemoveItem("expertise", index)
                          : undefined
                      }
                    />
                  ))}
                </Box>
              </CardContent>
            </Card>

            {/* Educación */}
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    mb: 2,
                  }}
                >
                  <Typography
                    variant="h6"
                    component="h3"
                    sx={{ fontWeight: 600 }}
                  >
                    Educación
                  </Typography>
                  {editMode && (
                    <IconButton
                      size="small"
                      onClick={() => openAddDialog("education")}
                    >
                      <Add />
                    </IconButton>
                  )}
                </Box>
                <List dense>
                  {formData.education?.map((degree, index) => (
                    <ListItem key={index} sx={{ px: 0 }}>
                      <ListItemText primary={degree} />
                      {editMode && (
                        <ListItemSecondaryAction>
                          <IconButton
                            edge="end"
                            size="small"
                            onClick={() => handleRemoveItem("education", index)}
                          >
                            <Delete />
                          </IconButton>
                        </ListItemSecondaryAction>
                      )}
                    </ListItem>
                  ))}
                </List>
              </CardContent>
            </Card>

            {/* Logros */}
            <Card>
              <CardContent>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    mb: 2,
                  }}
                >
                  <Typography
                    variant="h6"
                    component="h3"
                    sx={{ fontWeight: 600 }}
                  >
                    Logros y Reconocimientos
                  </Typography>
                  {editMode && (
                    <IconButton
                      size="small"
                      onClick={() => openAddDialog("achievement")}
                    >
                      <Add />
                    </IconButton>
                  )}
                </Box>
                <List dense>
                  {formData.achievements?.map((achievement, index) => (
                    <ListItem key={index} sx={{ px: 0 }}>
                      <ListItemText primary={achievement} />
                      {editMode && (
                        <ListItemSecondaryAction>
                          <IconButton
                            edge="end"
                            size="small"
                            onClick={() =>
                              handleRemoveItem("achievement", index)
                            }
                          >
                            <Delete />
                          </IconButton>
                        </ListItemSecondaryAction>
                      )}
                    </ListItem>
                  ))}
                </List>
              </CardContent>
            </Card>
          </Box>
        </Box>
      </Container>

      {/* Dialog para agregar elementos */}
      <Dialog
        open={showAddDialog}
        onClose={() => setShowAddDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          Agregar{" "}
          {dialogType === "expertise"
            ? "Área de Experticia"
            : dialogType === "education"
              ? "Educación"
              : "Logro"}
        </DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label={
              dialogType === "expertise"
                ? "Área de Experticia"
                : dialogType === "education"
                  ? "Educación"
                  : "Logro"
            }
            value={
              dialogType === "expertise"
                ? newExpertise
                : dialogType === "education"
                  ? newEducation
                  : newAchievement
            }
            onChange={(e) => {
              if (dialogType === "expertise") setNewExpertise(e.target.value);
              else if (dialogType === "education")
                setNewEducation(e.target.value);
              else setNewAchievement(e.target.value);
            }}
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowAddDialog(false)}>Cancelar</Button>
          <Button onClick={handleAddItem} variant="contained">
            Agregar
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
