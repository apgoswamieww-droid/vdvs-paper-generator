import { NextResponse } from "next/server";
import { resolveAdminScope } from "@/app/(dashboard)/dashboard/admin/scope";
import { uploadPassportPhoto, isCloudinaryConfigured } from "@/lib/cloudinary";

export async function POST(req: Request) {
  try {
    // Enforce admin authentication
    await resolveAdminScope();

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Cloudinary credentials are missing. Please configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in your .env file.",
        },
        { status: 503 }
      );
    }

    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;

      if (!file) {
        return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 });
      }

      // Validate image type
      const validTypes = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
      if (!validTypes.includes(file.type)) {
        return NextResponse.json(
          { success: false, error: "Invalid image format. Supported formats: JPG, PNG, WEBP." },
          { status: 400 }
        );
      }

      // Max 5MB file size
      if (file.size > 5 * 1024 * 1024) {
        return NextResponse.json(
          { success: false, error: "File size exceeds 5MB limit." },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const uploadResult = await uploadPassportPhoto(buffer);

      if (!uploadResult.success) {
        return NextResponse.json(
          { success: false, error: uploadResult.error || "Failed to upload image to Cloudinary." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        url: uploadResult.url,
        publicId: uploadResult.publicId,
        width: uploadResult.width,
        height: uploadResult.height,
      });
    }

    // Also support JSON body with base64 dataUrl
    if (contentType.includes("application/json")) {
      const body = await req.json();
      const { dataUrl } = body;

      if (!dataUrl || typeof dataUrl !== "string") {
        return NextResponse.json(
          { success: false, error: "No image data provided" },
          { status: 400 }
        );
      }

      const uploadResult = await uploadPassportPhoto(dataUrl);

      if (!uploadResult.success) {
        return NextResponse.json(
          { success: false, error: uploadResult.error || "Failed to upload image to Cloudinary." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        url: uploadResult.url,
        publicId: uploadResult.publicId,
      });
    }

    return NextResponse.json(
      { success: false, error: "Unsupported Content-Type. Use multipart/form-data or application/json." },
      { status: 400 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("[Student Photo Upload Route Error]:", err);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
