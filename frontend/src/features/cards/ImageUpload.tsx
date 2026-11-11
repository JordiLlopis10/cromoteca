import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import { Box, Button, LinearProgress, Stack, Typography } from '@mui/material';
import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { ACCEPTED_IMAGE_TYPES, imageProblem } from './cardFormSchema';

interface ImageUploadProps {
  value: File | null;
  /** Imagen actual del cromo, en modo edición. */
  currentImageUrl?: string | null;
  /** Porcentaje de carga, o null si no hay ninguna en curso. */
  progress?: number | null;
  onChange: (file: File | null) => void;
}

export function ImageUpload({
  value,
  currentImageUrl,
  progress = null,
  onChange,
}: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const previewUrl = useMemo(() => (value ? URL.createObjectURL(value) : null), [value]);
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const selectFile = (file: File | undefined) => {
    if (!file) return;
    const issue = imageProblem(file);
    setProblem(issue);
    onChange(issue ? null : file);
  };

  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    setIsDragging(false);
    selectFile(event.dataTransfer.files[0]);
  };

  const shownImage = previewUrl ?? currentImageUrl;

  return (
    <Stack spacing={1}>
      <Box
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          p: 1.5,
          border: 2,
          borderStyle: 'dashed',
          borderRadius: 2,
          borderColor: isDragging ? 'primary.main' : 'divider',
          backgroundColor: isDragging ? 'action.hover' : 'transparent',
          transition: 'border-color 80ms ease, background-color 80ms ease',
        }}
      >
        <Box
          sx={{
            width: 72,
            height: 72,
            flexShrink: 0,
            borderRadius: 1.5,
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'background.default',
          }}
        >
          {shownImage ? (
            <Box
              component="img"
              src={shownImage}
              alt="Vista previa del cromo"
              sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <ImageOutlinedIcon color="disabled" />
          )}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" noWrap>
            {value ? value.name : 'Arrastra una imagen o selecciónala'}
          </Typography>
          <Typography variant="caption" color="text.secondary" display="block">
            JPEG, PNG o WEBP, hasta 10 MB
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
            <Button size="small" onClick={() => inputRef.current?.click()}>
              {shownImage ? 'Cambiar imagen' : 'Seleccionar imagen'}
            </Button>
            {value && (
              <Button size="small" color="inherit" onClick={() => onChange(null)}>
                Quitar
              </Button>
            )}
          </Box>
        </Box>
        <input
          ref={inputRef}
          type="file"
          hidden
          aria-label="Imagen del cromo"
          accept={ACCEPTED_IMAGE_TYPES.join(',')}
          onChange={(event) => {
            selectFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </Box>
      {progress !== null && (
        <LinearProgress variant="determinate" value={progress} aria-label="Progreso de la carga" />
      )}
      {problem && (
        <Typography role="alert" variant="caption" color="error">
          {problem}
        </Typography>
      )}
    </Stack>
  );
}
