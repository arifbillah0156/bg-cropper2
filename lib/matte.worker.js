
import { pipeline, AutoModel, AutoProcessor, RawImage } from "@huggingface/transformers";

let loaded, name;

async function createRemover(model) {
  if (model.includes("BiRefNet")) {
    if (!self.navigator.gpu) {
      throw new Error("BiRefNet needs WebGPU. Use a current Chrome/Edge, or pick MODNet.");
    }

    const net = await AutoModel.from_pretrained(model, {
      device: "webgpu",
      dtype: "fp32",
      model_file_name: "model_fp16"
    });

    const processor = await AutoProcessor.from_pretrained(model);

    return async (blob) => {
      const image = await RawImage.fromBlob(blob);
      const { pixel_values } = await processor(image);
      const { output_image } = await net({ input_image: pixel_values });

      const mask = await RawImage.fromTensor(
        output_image[0].sigmoid().mul(255).to("uint8")
      ).resize(image.width, image.height);

      return image.putAlpha(mask);
    };
  }

  const make = (device) =>
    pipeline("background-removal", model, {
      device,
      dtype: "fp32"
    });

  const run = await make("webgpu").catch(() => make("wasm"));

  return async (blob) => {
    const result = await run(blob);
    return Array.isArray(result) ? result[0] : result;
  };
}

function load(model) {
  if (name !== model) {
    name = model;
    loaded = createRemover(model).catch((e) => {
      name = null;
      throw e;
    });
  }

  return loaded;
}

self.onmessage = async ({ data: { blob, model } }) => {
  try {
    const img = await (await load(model))(blob);
    const { width: w, height: h, data, channels } = img;

    if (channels !== 4) {
      throw new Error("Model returned no alpha mask");
    }

    const px = new Uint8ClampedArray(data);

    // Convert transparent background to white
    for (let i = 0; i < px.length; i += 4) {
      let a = px[i + 3];

      a = a < 14 ? 0 : a > 242 ? 255 : a;

      for (let c = 0; c < 3; c++) {
        px[i + c] =
          (px[i + c] * a + 255 * (255 - a)) / 255;
      }

      px[i + 3] = 255;
    }

    // Resize image to 300x300
    let cur = new OffscreenCanvas(w, h);

    cur.getContext("2d").putImageData(
      new ImageData(px, w, h),
      0,
      0
    );

    const size = 300;

    const next = new OffscreenCanvas(size, size);
    const g = next.getContext("2d");

    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";

    g.drawImage(cur, 0, 0, size, size);

    cur = next;

    // Export JPEG at 100% quality
    self.postMessage({
      blob: await cur.convertToBlob({
        type: "image/jpeg",
        quality: 1.0
      })
    });

  } catch (e) {
    self.postMessage({
      error: e.message || String(e)
    });
  }
};
