export default {
  webpack(config) {
    Object.assign(config.resolve.alias, { sharp$: false, "onnxruntime-node$": false });
    return config;
  },
};
