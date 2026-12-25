import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["node_modules/**", "output/**", "build/**"] },
  { files: ["**/*.{ts,tsx}"], extends: [tseslint.configs.recommended] },
);
