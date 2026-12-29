/** Re-encodes a phone photo as a small JPEG, so large pictures upload quickly instead of being refused. */
export async function shrinkImage(file: File, max = 900): Promise<File> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("image"))), "image/jpeg", 0.85));
  return new File([blob], "cover.jpg", { type: "image/jpeg" });
}
