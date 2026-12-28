import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

// Fechas: el día de toISOString() es el de UTC, y el servidor (Vercel) corre en UTC
const UTC_DAY_MESSAGE =
  "toISOString() da la fecha en UTC: desde las 21:00 es la del día siguiente. Usá todayInArgentina() o formatLocalDate() de @/lib/dates/argentina.";
const SERVER_DATE_MESSAGE = "El servidor corre en UTC. Usá las funciones de @/lib/dates/argentina.";

const utcDayRestrictions = [
  "CallExpression[callee.property.name=/^(slice|substring)$/][callee.object.callee.property.name='toISOString'][arguments.0.value=0][arguments.1.value=10]",
  "CallExpression[callee.property.name='split'][callee.object.callee.property.name='toISOString'][arguments.0.value='T']",
].map((selector) => ({ selector, message: UTC_DAY_MESSAGE }));

const serverDateRestrictions = [
  {
    selector: "CallExpression[callee.property.name=/^(getDate|getDay|getMonth|getFullYear|getHours|toLocaleDateString|toLocaleTimeString)$/]",
    message: SERVER_DATE_MESSAGE,
  },
];

const dateRuleIgnores = ["**/__tests__/**", "**/*.test.*", "**/*.spec.*", "e2e/**", "lib/dates/argentina.ts"];

const eslintConfig = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "public/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
      "next-env.d.ts",
    ],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: dateRuleIgnores,
    rules: { "no-restricted-syntax": ["error", ...utcDayRestrictions] },
  },
  // Reemplaza al bloque anterior en app/api: por eso repite sus restricciones
  {
    files: ["app/api/**"],
    ignores: dateRuleIgnores,
    rules: { "no-restricted-syntax": ["error", ...utcDayRestrictions, ...serverDateRestrictions] },
  },
];

export default eslintConfig;
