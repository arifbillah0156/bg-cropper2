import { FaceDetector, FilesetResolver } from "@mediapipe/tasks-vision";
// MediaPipe logs harmless INFO messages through console.error
if (typeof window !== "undefined") {
  const originalError = console.error;
  console.error = (...args) => {
    if (typeof args[0] === "string" && args[0].startsWith("INFO:")) return console.info(...args);
    originalError(...args);
  };
}

let detector;
const getDetector = () => (detector ??= (async () => {
  const files = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
  return FaceDetector.createFromOptions(files, {
    baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite" },
    runningMode: "IMAGE",
  });
})().catch((e) => { detector = null; throw e; }));

const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });

export async function faceCrop(file, { ratio, centerY }, adj) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const src = canvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
  src.getContext("2d").drawImage(bmp, 0, 0, src.width, src.height);
  bmp.close();
  const { width: W, height: H } = src;
  const faces = (await getDetector()).detect(src).detections;
  const face = faces.map((d) => d.boundingBox).sort((a, b) => b.width * b.height - a.width * a.height)[0];
  let side = Math.min(W, H), cx = W / 2, cy = H / 2;
  if (face) {
    side = face.height / ratio;
    cx = face.originX + face.width / 2;
    cy = face.originY + face.height / 2 + (0.5 - centerY) * side;
  }
  side /= adj.zoom;
  const x = cx - side / 2 - adj.x * side, y = cy - side / 2 - adj.y * side;
  const out = canvas(600, 600), g = out.getContext("2d"), s = 600 / side;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 600, 600);
  g.imageSmoothingQuality = "high";
  g.drawImage(src, -x * s, -y * s, W * s, H * s);
  const blob = await new Promise((r) => out.toBlob(r, "image/png"));
  const warning = !face ? "No face found: centre crop used. Please adjust."
    : faces.length > 1 ? "Several faces: used the largest. Please check." : "";
  return { blob, warning };
}
