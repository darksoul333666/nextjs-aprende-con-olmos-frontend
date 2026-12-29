"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Box, CircularProgress } from "@mui/material";

// El editor viejo reemplazaba las secciones guardadas al publicar.
// Ahora todos los cursos, incluidos los borradores, se editan en /courses/edit/[id].
export default function LegacyTeacherCourseEditRedirect() {
  const params = useParams();
  const router = useRouter();
  const courseId = params.id as string;

  useEffect(() => {
    if (courseId) router.replace(`/courses/edit/${courseId}`);
  }, [courseId, router]);

  return (
    <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
      <CircularProgress />
    </Box>
  );
}
