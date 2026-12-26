const imageExtensions = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "bmp",
  "webp",
  "tif",
  "tiff",
  "heic",
  "heif",
]);
const mediaExtensions = new Set([
  "mp3",
  "wav",
  "m4a",
  "aac",
  "ogg",
  "oga",
  "flac",
  "opus",
  "aiff",
  "aif",
  "wma",
  "mp4",
  "mov",
  "m4v",
  "avi",
  "mkv",
  "webm",
  "mpeg",
  "mpg",
  "ts",
  "mts",
  "m2ts",
]);
export function fileKind(file: Pick<File, "name" | "type">) {
  const mime = file.type.toLowerCase();
  const name = file.name.trim().toLowerCase();
  const dot = name.lastIndexOf(".");
  const extension = dot >= 0 ? name.slice(dot + 1) : "";
  if (mime.startsWith("image/") || imageExtensions.has(extension)) return "image";
  if (mime.startsWith("audio/") || mime.startsWith("video/") || mediaExtensions.has(extension))
    return "media";
  return "other";
}
export function classifyDrop(
  data: Pick<DataTransfer, "files" | "items">,
):
  | { kind: "images"; files: File[] }
  | { kind: "media"; file: File }
  | { kind: "unsupported" | "multiple" } {
  const directory = Array.from(data.items).some((item) => {
    try {
      return Boolean(item.webkitGetAsEntry?.()?.isDirectory);
    } catch {
      return false;
    }
  });
  if (directory) return { kind: "unsupported" };
  const files = Array.from(data.files);
  if (!files.length) return { kind: "unsupported" };
  if (files.every((file) => fileKind(file) === "image")) return { kind: "images", files };
  if (files.length > 1) return { kind: "multiple" };
  if (fileKind(files[0]) === "media") return { kind: "media", file: files[0] };
  return { kind: "unsupported" };
}
