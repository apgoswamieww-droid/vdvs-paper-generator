"use client";

import { useState, useRef, DragEvent, ChangeEvent } from "react";
import Image from "next/image";
import { toast } from "sonner";
import {
  Upload,
  Camera,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";

export const DUMMY_STUDENT_PHOTO = "/images/dummy-student.svg";

export interface PassportPhotoUploaderProps {
  value?: string | null;
  onChange: (url: string) => void;
  disabled?: boolean;
}

/**
 * Resizes and center-crops an image on HTML5 canvas to exact 413 × 531 px passport dimensions.
 */
function resizeToPassportCanvas(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new window.Image();
      img.onload = () => {
        const targetWidth = 413;
        const targetHeight = 531;
        const targetRatio = targetWidth / targetHeight;

        const canvas = document.createElement("canvas");
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          reject(new Error("Unable to create canvas context"));
          return;
        }

        // Calculate center crop
        const imgRatio = img.width / img.height;
        let sourceX = 0;
        let sourceY = 0;
        let sourceWidth = img.width;
        let sourceHeight = img.height;

        if (imgRatio > targetRatio) {
          // Image is wider than passport aspect ratio: crop sides
          sourceWidth = img.height * targetRatio;
          sourceX = (img.width - sourceWidth) / 2;
        } else {
          // Image is taller than passport aspect ratio: prioritize upper-center (face)
          sourceHeight = img.width / targetRatio;
          sourceY = Math.max(0, (img.height - sourceHeight) * 0.25);
        }

        // Draw image onto 413x531 canvas
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(
          img,
          sourceX,
          sourceY,
          sourceWidth,
          sourceHeight,
          0,
          0,
          targetWidth,
          targetHeight
        );

        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error("Canvas conversion to Blob failed"));
            }
          },
          "image/jpeg",
          0.92
        );
      };
      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export function PassportPhotoUploader({
  value,
  onChange,
  disabled = false,
}: PassportPhotoUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentDisplayUrl = (!previewError && value && value.trim()) ? value : DUMMY_STUDENT_PHOTO;
  const hasCustomPhoto = Boolean(value && value.trim() && value !== DUMMY_STUDENT_PHOTO && !previewError);

  const handleProcessAndUpload = async (file: File) => {
    // Validate file type
    const validTypes = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
    if (!validTypes.includes(file.type)) {
      toast.error("Invalid file format. Please select a JPG, PNG, or WEBP image.");
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      toast.error("File size is too large. Maximum size is 8MB.");
      return;
    }

    setUploading(true);
    setPreviewError(false);

    try {
      // 1. Client-side normalize & crop to exact 413 × 531 px
      const passportBlob = await resizeToPassportCanvas(file);
      const passportFile = new File([passportBlob], `passport_${Date.now()}.jpg`, {
        type: "image/jpeg",
      });

      // 2. Upload to Cloudinary API route
      const formData = new FormData();
      formData.append("file", passportFile);

      const response = await fetch("/api/upload/student-photo", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to upload to Cloudinary.");
      }

      onChange(data.url);
      toast.success("Passport photo uploaded to Cloudinary (413 × 531 px)!");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Upload failed.";
      toast.error(message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleProcessAndUpload(file);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!disabled && !uploading) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled || uploading) return;

    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleProcessAndUpload(file);
    }
  };

  const handleRemovePhoto = () => {
    onChange("");
    setPreviewError(false);
    toast.info("Passport photo reset to default dummy image.");
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-semibold flex items-center gap-1.5 text-foreground">
          <Camera className="h-4 w-4 text-primary" />
          Passport Photograph
        </Label>
        <Badge
          variant="outline"
          className="text-[11px] font-mono px-2 py-0.5 border-primary/30 text-primary bg-primary/5"
        >
          413 × 531 px (35 × 45 mm)
        </Badge>
      </div>

      <div className="flex flex-col sm:flex-row gap-5 items-start">
        {/* Passport Photo Frame (exact 413:531 aspect ratio) */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !disabled && !uploading && fileInputRef.current?.click()}
          className={`group relative w-36 sm:w-44 aspect-[413/531] rounded-xl overflow-hidden border-2 transition-all cursor-pointer shadow-md flex-shrink-0 bg-muted/40 ${
            isDragging
              ? "border-primary ring-4 ring-primary/20 scale-[1.02]"
              : "border-border hover:border-primary/60 hover:shadow-lg"
          } ${disabled ? "pointer-events-none opacity-60" : ""}`}
        >
          {/* Main Image (Cloudinary or Dummy) */}
          <img
            src={currentDisplayUrl}
            alt="Student Passport Photo"
            className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
            onError={() => setPreviewError(true)}
          />

          {/* Uploading Overlay */}
          {uploading && (
            <div className="absolute inset-0 bg-background/85 backdrop-blur-xs flex flex-col items-center justify-center gap-2 p-3 text-center">
              <Loader2 className="h-7 w-7 text-primary animate-spin" />
              <p className="text-xs font-semibold text-foreground">Uploading...</p>
              <p className="text-[10px] text-muted-foreground font-mono">Resizing 413×531</p>
            </div>
          )}

          {/* Hover Overlay */}
          {!uploading && (
            <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 p-3 text-white text-center">
              <Upload className="h-6 w-6 text-white drop-shadow" />
              <span className="text-xs font-semibold drop-shadow">
                {hasCustomPhoto ? "Change Photo" : "Upload Photo"}
              </span>
              <span className="text-[10px] opacity-80">Click or Drag & Drop</span>
            </div>
          )}

          {/* Status Ribbon / Badge */}
          <div className="absolute top-2 left-2 z-10 pointer-events-none">
            {hasCustomPhoto ? (
              <Badge className="bg-emerald-600/90 text-white text-[10px] px-1.5 py-0 shadow-sm flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" />
                Custom
              </Badge>
            ) : (
              <Badge variant="secondary" className="bg-background/85 text-foreground text-[10px] px-1.5 py-0 shadow-sm backdrop-blur-xs">
                Dummy Photo
              </Badge>
            )}
          </div>
        </div>

        {/* Controls & Guidance */}
        <div className="flex-1 space-y-3 pt-1">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/jpg"
            onChange={handleFileChange}
            className="hidden"
            disabled={disabled || uploading}
          />

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled || uploading}
              className="gap-1.5 font-medium"
            >
              <Upload className="h-4 w-4 text-primary" />
              {hasCustomPhoto ? "Replace Passport Photo" : "Upload Passport Photo"}
            </Button>

            {hasCustomPhoto && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRemovePhoto}
                disabled={disabled || uploading}
                className="text-destructive hover:bg-destructive/10 gap-1.5"
              >
                <Trash2 className="h-4 w-4" />
                Remove Photo
              </Button>
            )}
          </div>

          <div className="rounded-lg bg-muted/50 p-3 border border-border/60 text-xs space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>Standard Passport Guidelines:</span>
            </div>
            <ul className="text-muted-foreground space-y-1 list-disc list-inside">
              <li>Dimensions: <strong>413 × 531 pixels</strong> (Auto-cropped to standard 35 × 45 mm ratio).</li>
              <li>Stored securely on <strong>Cloudinary CDN</strong> with high-speed delivery.</li>
              <li>A default dummy image is automatically used if no photo is uploaded.</li>
              <li>Supported formats: JPG, PNG, WEBP (Max 8MB).</li>
            </ul>
          </div>

          {hasCustomPhoto && value && (
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground pt-1">
              <span className="truncate max-w-xs font-mono">{value}</span>
              <a
                href={value}
                target="_blank"
                rel="noreferrer"
                className="text-primary hover:underline flex items-center gap-0.5 inline-flex shrink-0"
              >
                View full <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
