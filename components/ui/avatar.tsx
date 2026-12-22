"use client";

import * as React from "react";
import { cn } from "cn";

type AvatarContextValue = {
  imageLoaded: boolean;
  setImageLoaded: (loaded: boolean) => void;
};

const AvatarContext = React.createContext<AvatarContextValue>({
  imageLoaded: false,
  setImageLoaded: () => {},
});

function Avatar({
  className,
  size = "default",
  style,
  ...props
}: React.ComponentProps<"div"> & {
  size?: "default" | "sm" | "lg";
}) {
  const [imageLoaded, setImageLoaded] = React.useState(false);
  const hasExplicitSize =
    typeof className === "string" && /\b[hw]-\d+/.test(className);
  const dim = size === "lg" ? 40 : size === "sm" ? 24 : 32;

  return (
    <AvatarContext.Provider value={{ imageLoaded, setImageLoaded }}>
      <div
        data-slot="avatar"
        data-size={size}
        style={hasExplicitSize ? style : { width: dim, height: dim, ...style }}
        className={cn(
          "position-relative d-inline-flex align-items-center justify-content-center rounded-circle overflow-hidden bg-body-tertiary border flex-shrink-0",
          className
        )}
        {...props}
      />
    </AvatarContext.Provider>
  );
}

function AvatarImage({
  className,
  alt = "",
  src,
  onLoad,
  onError,
  ...props
}: React.ComponentProps<"img">) {
  const { imageLoaded, setImageLoaded } = React.useContext(AvatarContext);
  const imgRef = React.useRef<HTMLImageElement>(null);

  React.useEffect(() => {
    if (!src) {
      setImageLoaded(false);
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setImageLoaded(true);
    } else if (typeof src === "string" && src.startsWith("data:")) {
      setImageLoaded(true);
    }
  }, [src, setImageLoaded]);

  if (!src) return null;

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      data-slot="avatar-image"
      onLoad={(e) => {
        setImageLoaded(true);
        onLoad?.(e);
      }}
      onError={(e) => {
        setImageLoaded(false);
        onError?.(e);
      }}
      className={cn(
        "w-100 h-100 object-fit-cover rounded-circle",
        !imageLoaded && "d-none",
        className
      )}
      {...props}
    />
  );
}

function AvatarFallback({ className, ...props }: React.ComponentProps<"span">) {
  const { imageLoaded } = React.useContext(AvatarContext);
  if (imageLoaded) return null;

  return (
    <span
      data-slot="avatar-fallback"
      className={cn(
        "d-flex w-100 h-100 align-items-center justify-content-center rounded-circle bg-body-secondary text-body-secondary fw-semibold small",
        className
      )}
      {...props}
    />
  );
}

function AvatarBadge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="avatar-badge"
      className={cn(
        "position-absolute bottom-0 end-0 rounded-circle bg-primary text-white border border-2 border-white d-inline-flex align-items-center justify-content-center",
        className
      )}
      style={{ width: 10, height: 10 }}
      {...props}
    />
  );
}

function AvatarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group"
      className={cn("d-flex align-items-center", className)}
      {...props}
    />
  );
}

function AvatarGroupCount({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group-count"
      className={cn(
        "d-inline-flex align-items-center justify-content-center rounded-circle bg-body-secondary text-body-secondary small border",
        className
      )}
      style={{ width: 32, height: 32 }}
      {...props}
    />
  );
}

export {
  Avatar,
  AvatarImage,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarBadge,
};
