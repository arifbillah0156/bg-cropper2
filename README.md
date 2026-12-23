# ID Photo Studio
Requires Node 20.9+. Run `npm install`, then `npm run dev`, and open http://localhost:3000.
Production: `npm run build && npm start` (host over HTTPS).

No API keys. Photos are processed in the browser. The first run needs internet to fetch:
- MediaPipe runtime (jsDelivr) and BlazeFace model (Google storage)
- BiRefNet Lite (123 MB, WebGPU only, third-party ONNX conversion), MODNet or RMBG-1.4 weights (Hugging Face), then cached by the browser

RMBG-1.4 is licensed for non-commercial use; check its terms before using it for paid work.
Tailwind 4 is configured in CSS, so there is no tailwind.config file.

Structure: app/ (page, layout, styles), components/Card.jsx,
lib/ (crop.js: face detection; matte.worker.js: background removal; download.js).
