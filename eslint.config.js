import eslint from "@eslint/js";
import tseslint from "typescript-eslint";
import eslintConfigPrettier from "eslint-config-prettier";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";

export default tseslint.config(
	eslint.configs.recommended,
	...tseslint.configs.recommended,
	...tseslint.configs.stylistic,
	{
		// Global settings
		settings: {
			react: {
				version: "detect",
			},
		},

		// Global linting rules
		rules: {
			// TypeScript specific rules
			"@typescript-eslint/explicit-function-return-type": "off",
			"@typescript-eslint/explicit-module-boundary-types": "off",
			"@typescript-eslint/no-explicit-any": "warn",
			"@typescript-eslint/no-unused-vars": [
				"warn",
				{
					argsIgnorePattern: "^_",
					varsIgnorePattern: "^_",
				},
			],
			"@typescript-eslint/consistent-type-imports": [
				"error",
				{
					prefer: "type-imports",
					disallowTypeAnnotations: false,
				},
			],

			// General rules
			"no-console": ["warn", { allow: ["warn", "error"] }],
			"no-debugger": "warn",
			"no-duplicate-imports": "error",
			"no-unused-vars": "off", // Use TypeScript's version instead
			"prefer-const": "error",

			// React specific rules
			"react/prop-types": "off", // We're using TypeScript instead
			"react/react-in-jsx-scope": "off", // Not needed in React 17+
			"react/jsx-no-target-blank": "error",
			"react/jsx-curly-brace-presence": ["error", "never"],
			"react-hooks/rules-of-hooks": "error",
			"react-hooks/exhaustive-deps": "warn",
			"react-refresh/only-export-components": [
				"warn",
				{
					allowConstantExport: true,
				},
			],
		},
	},
	// Separate configs for client and server directories
	{
		files: ["src/client/**/*.{ts,tsx}"],
		plugins: {
			react: react,
			"react-hooks": reactHooks,
			"react-refresh": reactRefresh,
		},
		languageOptions: {
			parserOptions: {
				ecmaFeatures: {
					jsx: true,
				},
			},
		},
		rules: {
			// Client-specific rules
			"react/jsx-filename-extension": ["error", { extensions: [".tsx"] }],
		},
	},
	{
		files: ["src/server/**/*.ts"],
		rules: {
			// Server-specific rules
			"no-console": "off", // Allow console.log for server logging
		},
	},
	// Config for test files
	{
		files: ["**/*.test.{ts,tsx}", "**/*.spec.{ts,tsx}"],
		rules: {
			"@typescript-eslint/no-explicit-any": "off",
			"no-console": "off",
		},
	},
	// Apply Prettier config last to avoid conflicts
	eslintConfigPrettier
);
