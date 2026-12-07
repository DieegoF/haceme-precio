// Lint del CI: frena errores reales (variables que no existen, hooks mal usados).
// Lo que es solo prolijidad queda como aviso y no rompe el CI.
import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";

export default [
  { ignores: ["dist", "dist-ssr", "node_modules", "supabase/functions"] },
  { linterOptions: { reportUnusedDisableDirectives: "off" } },
  {
    files: ["src/**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser, __APP_COMMIT__: "readonly" },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...js.configs.recommended.rules,
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "off",
      // JSX usa los componentes importados: sin el plugin de React, no-unused-vars los marcaría mal.
      "no-unused-vars": "off",
      "no-empty": ["warn", { allowEmptyCatch: true }],
    },
  },
  {
    files: ["server.js", "*.config.js", "tests/**/*.js", "scripts/**/*.mjs", "tests/**/*.mjs"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: { ...globals.node } },
    rules: { ...js.configs.recommended.rules, "no-unused-vars": "warn" },
  },
];
