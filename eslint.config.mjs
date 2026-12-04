import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/**", "out/**", "node_modules/**", "api/aiGuard.cjs", "api/cfImage.cjs", "api/aiGuard.test.cjs", "api/cloudSync.test.cjs"] },
  ...coreWebVitals,
  ...typescript,
  {
    rules: {
      "@next/next/no-img-element": "off",
    },
  },
];

export default config;
