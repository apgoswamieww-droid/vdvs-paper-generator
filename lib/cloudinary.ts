import { v2 as cloudinary } from "cloudinary";

// ============================================================
//  Cloudinary Configuration & Upload Utilities
// ============================================================

const cloudName = process.env.CLOUDINARY_CLOUD_NAME || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.CLOUDINARY_API_KEY;
const apiSecret = process.env.CLOUDINARY_API_SECRET;
const cloudinaryUrl = process.env.CLOUDINARY_URL;

if (cloudinaryUrl) {
  cloudinary.config({ secure: true });
} else if (cloudName && apiKey && apiSecret) {
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
}

export function isCloudinaryConfigured(): boolean {
  if (cloudinaryUrl) return true;
  return Boolean(cloudName && apiKey && apiSecret);
}

export type CloudinaryUploadResult = {
  success: boolean;
  url?: string;
  publicId?: string;
  width?: number;
  height?: number;
  error?: string;
};

/**
 * Uploads a student passport photograph to Cloudinary.
 * Automatically enforces 413 × 531 px passport dimensions with face-detection centering.
 */
export async function uploadPassportPhoto(
  fileSource: string | Buffer,
  options?: {
    studentId?: string;
    folder?: string;
  }
): Promise<CloudinaryUploadResult> {
  if (!isCloudinaryConfigured()) {
    return {
      success: false,
      error:
        "Cloudinary is not configured. Please add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to your .env file.",
    };
  }

  try {
    const folder = options?.folder || "vdvs/student-passports";
    let uploadTarget: string;

    if (Buffer.isBuffer(fileSource)) {
      uploadTarget = `data:image/jpeg;base64,${fileSource.toString("base64")}`;
    } else {
      uploadTarget = fileSource;
    }

    const result = await cloudinary.uploader.upload(uploadTarget, {
      folder,
      public_id: options?.studentId ? `student_${options.studentId}_${Date.now()}` : undefined,
      resource_type: "image",
      transformation: [
        {
          width: 413,
          height: 531,
          crop: "fill",
          gravity: "face",
          quality: "auto",
          fetch_format: "auto",
        },
      ],
    });

    return {
      success: true,
      url: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Cloudinary upload failed";
    console.error("[Cloudinary Upload Error]:", err);
    return {
      success: false,
      error: message,
    };
  }
}

export default cloudinary;
