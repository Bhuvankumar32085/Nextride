import axios from "axios";
import { cloudinaryApi } from "@/app/axios/utilsApi";

export type CloudinaryFolder =
  | "nextride"
  | "nextride/documents"
  | "nextride/vehicles";

export interface UploadedCloudinaryAsset {
  public_id: string;
  url: string;
}

interface SignatureResponse {
  success: boolean;
  signature: string;
  timestamp: number;
  folder: string;
  cloudName: string;
  apiKey: string;
}

/**
 * Fetches a short-lived signature from Utils service and uploads the file
 * directly from the browser to Cloudinary, bypassing backend memory/payload limits.
 */
export async function uploadToCloudinaryDirect(
  file: File,
  folder: CloudinaryFolder = "nextride",
): Promise<UploadedCloudinaryAsset> {
  const { data: sigData } = await cloudinaryApi.post<SignatureResponse>(
    "/signature",
    { folder },
  );

  if (
    !sigData?.signature ||
    !sigData?.timestamp ||
    !sigData?.cloudName ||
    !sigData?.apiKey
  ) {
    throw new Error("Failed to obtain upload signature");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", sigData.apiKey);
  formData.append("timestamp", String(sigData.timestamp));
  formData.append("signature", sigData.signature);
  formData.append("folder", sigData.folder);

  const uploadUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    sigData.cloudName,
  )}/auto/upload`;

  const { data: cloudRes } = await axios.post<{
    public_id: string;
    secure_url: string;
  }>(uploadUrl, formData);

  if (!cloudRes?.public_id || !cloudRes?.secure_url) {
    throw new Error("Cloudinary upload did not return asset metadata");
  }

  return {
    public_id: cloudRes.public_id,
    url: cloudRes.secure_url,
  };
}
