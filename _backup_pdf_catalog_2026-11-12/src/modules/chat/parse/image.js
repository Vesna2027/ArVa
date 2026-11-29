import { fileMeta, readAsDataUrl } from "./util.js";

function shrinkImage(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const maxEdge = 1600;
      const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.86));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      resolve("");
    };
    image.src = url;
  });
}

export const imageParser = {
  id: "image",
  label: "изображение",
  match(file) {
    return Boolean(file && file.type && file.type.startsWith("image/") && file.type !== "image/svg+xml");
  },
  async parse(file) {
    const meta = fileMeta(file);
    const data = (await shrinkImage(file)) || (await readAsDataUrl(file));
    if (!data) return null;
    return {
      ...meta,
      kind: "image",
      parser: "image",
      parsed: true,
      data,
      preview: data
    };
  }
};
