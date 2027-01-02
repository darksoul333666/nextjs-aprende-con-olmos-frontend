"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Box, Chip, IconButton, Slider, Tooltip, Typography, Button, CircularProgress } from "@mui/material";
import {
  PlayArrow,
  Pause,
  VolumeUp,
  VolumeOff,
  Fullscreen,
  FullscreenExit,
  Visibility,
} from "@mui/icons-material";
import screenfull from "screenfull";
import ReactPlayer from "react-player";

const PlayerComponent = ReactPlayer as React.ElementType;

interface CoursePreviewPlayerProps {
  url: string;
  startSeconds: number;
  endSeconds: number;
  autoPlay?: boolean;
  onEnded?: () => void;
  // Texto de la etiqueta de arriba a la izquierda
  label?: string;
}

// "1:05" o "1:02:05"
export const formatClock = (seconds: number): string => {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

/**
 * Reproduce solo un tramo del video (de startSeconds a endSeconds).
 * Arranca en silencio porque los navegadores no dejan reproducir solo con sonido.
 */
export const CoursePreviewPlayer: React.FC<CoursePreviewPlayerProps> = ({
  url,
  startSeconds,
  endSeconds,
  autoPlay = true,
  onEnded,
  label = "Vista previa gratis",
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const startedRef = useRef(false);
  const endedRef = useRef(false);
  const [isMounted, setIsMounted] = useState(false);
  const [playing, setPlaying] = useState(autoPlay);
  const [muted, setMuted] = useState(autoPlay);
  const [currentTime, setCurrentTime] = useState(startSeconds);
  const [isLoading, setIsLoading] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const length = Math.max(1, endSeconds - startSeconds);

  useEffect(() => setIsMounted(true), []);

  // Al cambiar el video o el tramo, empezar de nuevo
  useEffect(() => {
    startedRef.current = false;
    endedRef.current = false;
    setCurrentTime(startSeconds);
    setPlaying(autoPlay);
    setIsLoading(true);
  }, [url, startSeconds, endSeconds, autoPlay]);

  useEffect(() => {
    if (!screenfull.isEnabled) return;
    const onChange = () => setIsFullscreen(screenfull.isFullscreen);
    screenfull.on("change", onChange);
    return () => screenfull.off("change", onChange);
  }, []);

  const jumpToStart = useCallback(() => {
    const player = videoRef.current;
    if (!player || startedRef.current) return;
    startedRef.current = true;
    if (startSeconds > 0) player.currentTime = startSeconds;
  }, [startSeconds]);

  const finish = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true;
    setPlaying(false);
    setCurrentTime(endSeconds);
    if (screenfull.isEnabled && screenfull.isFullscreen) screenfull.exit();
    onEnded?.();
  }, [endSeconds, onEnded]);

  const handleTimeUpdate = () => {
    const player = videoRef.current;
    if (!player || !startedRef.current) return;
    const t = player.currentTime;
    // No dejar ver fuera del tramo
    if (t < startSeconds - 1) {
      player.currentTime = startSeconds;
      return;
    }
    if (t >= endSeconds) {
      player.pause?.();
      finish();
      return;
    }
    setCurrentTime(t);
  };

  const handlePlayPause = () => {
    if (endedRef.current) {
      // Volver a ver desde el inicio del tramo
      endedRef.current = false;
      if (videoRef.current) videoRef.current.currentTime = startSeconds;
      setCurrentTime(startSeconds);
      setPlaying(true);
      return;
    }
    setPlaying((value) => !value);
  };

  const handleSeek = (_: Event, value: number | number[]) => {
    const offset = Array.isArray(value) ? value[0] : value;
    const target = Math.min(endSeconds - 0.5, startSeconds + offset);
    if (videoRef.current) videoRef.current.currentTime = target;
    endedRef.current = false;
    setCurrentTime(target);
  };

  const handleFullscreen = () => {
    if (screenfull.isEnabled && containerRef.current) screenfull.toggle(containerRef.current);
  };

  const elapsed = Math.min(length, Math.max(0, currentTime - startSeconds));

  return (
    <Box
      ref={containerRef}
      sx={{
        width: "100%",
        aspectRatio: "16 / 9",
        position: "relative",
        bgcolor: "#000",
        borderRadius: isFullscreen ? 0 : 2,
        overflow: "hidden",
      }}
    >
      {isMounted && (
        <div onClick={handlePlayPause} style={{ width: "100%", height: "100%", cursor: "pointer" }}>
          {React.createElement(PlayerComponent, {
            ref: videoRef,
            src: url,
            width: "100%",
            height: "100%",
            playing,
            muted,
            playsInline: true,
            onLoadedMetadata: jumpToStart,
            onDurationChange: jumpToStart,
            onCanPlay: () => {
              jumpToStart();
              setIsLoading(false);
            },
            onPlay: () => {
              setPlaying(true);
              setIsLoading(false);
            },
            onPause: () => setPlaying(false),
            onWaiting: () => setIsLoading(true),
            onPlaying: () => setIsLoading(false),
            onTimeUpdate: handleTimeUpdate,
            onEnded: finish,
            onError: () => setIsLoading(false),
          })}
        </div>
      )}

      <Chip
        icon={<Visibility />}
        label={label}
        color="primary"
        size="small"
        sx={{ position: "absolute", top: 12, left: 12, pointerEvents: "none" }}
      />

      {isLoading && (
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <CircularProgress sx={{ color: "white" }} />
        </Box>
      )}

      {muted && playing && (
        <Button
          variant="contained"
          size="small"
          startIcon={<VolumeUp />}
          onClick={() => setMuted(false)}
          sx={{ position: "absolute", top: 12, right: 12 }}
        >
          Activar sonido
        </Button>
      )}

      <Box
        sx={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          px: 2,
          pt: 3,
          pb: 1,
          background: "linear-gradient(transparent, rgba(0,0,0,0.75))",
          color: "white",
        }}
      >
        <Slider
          size="small"
          min={0}
          max={length}
          step={0.5}
          value={elapsed}
          onChange={handleSeek}
          aria-label="Avance de la vista previa"
          sx={{ color: "primary.light", py: 1 }}
        />
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <IconButton size="small" onClick={handlePlayPause} sx={{ color: "white" }} aria-label={playing ? "Pausar" : "Reproducir"}>
            {playing ? <Pause /> : <PlayArrow />}
          </IconButton>
          <IconButton size="small" onClick={() => setMuted((m) => !m)} sx={{ color: "white" }} aria-label={muted ? "Activar sonido" : "Silenciar"}>
            {muted ? <VolumeOff /> : <VolumeUp />}
          </IconButton>
          <Typography variant="caption" sx={{ flex: 1 }}>
            {formatClock(elapsed)} / {formatClock(length)}
          </Typography>
          {screenfull.isEnabled && (
            <Tooltip title={isFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}>
              <IconButton size="small" onClick={handleFullscreen} sx={{ color: "white" }}>
                {isFullscreen ? <FullscreenExit /> : <Fullscreen />}
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default CoursePreviewPlayer;
