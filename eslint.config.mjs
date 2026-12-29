import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

const maxLines = (max) => ({ 'max-lines': ['error', { max }] });

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/', '**/*.mjs'] },
  eslint.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  prettier,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      // Nest modules are empty classes
      '@typescript-eslint/no-extraneous-class': 'off',
      '@typescript-eslint/no-magic-numbers': [
        'error',
        { ignore: [-1, 0, 1], ignoreEnums: true, ignoreReadonlyClassProperties: true },
      ],
      ...maxLines(300),
      'max-lines-per-function': ['error', { max: 40 }],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TSInterfaceDeclaration, TSTypeAliasDeclaration, TSTypeLiteral',
          message: 'Declare types in the .types.ts file of the module or in src/common/types.',
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'process', property: 'env', message: 'Use src/config instead.' },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@modules/**/*.repository', '../**/*.repository'],
              message: "Use the other module's service, never its repository.",
            },
          ],
        },
      ],
      '@typescript-eslint/naming-convention': [
        'error',
        { selector: 'typeLike', format: ['PascalCase'] },
        { selector: 'function', format: ['camelCase', 'PascalCase'] },
        {
          selector: ['classMethod', 'parameter'],
          format: ['camelCase'],
          leadingUnderscore: 'allow',
        },
        { selector: 'variable', format: ['camelCase', 'UPPER_CASE', 'PascalCase'] },
      ],
    },
  },
  { files: ['**/*.types.ts'], rules: { 'no-restricted-syntax': 'off' } },
  { files: ['src/config/**/*.ts'], rules: { 'no-restricted-properties': 'off' } },
  { files: ['**/*.constants.ts'], rules: { '@typescript-eslint/no-magic-numbers': 'off' } },
  { files: ['src/config/*.config.ts'], rules: { '@typescript-eslint/no-magic-numbers': 'off' } },
  {
    files: ['**/*.test.ts'],
    rules: { '@typescript-eslint/no-magic-numbers': 'off', 'max-lines-per-function': 'off' },
  },
  // app.module.ts lists every module, so only feature modules get the small limit
  { files: ['src/modules/**/*.module.ts'], rules: maxLines(50) },
  { files: ['src/**/*.controller.ts', 'src/**/*.dto.ts'], rules: maxLines(150) },
  { files: ['src/**/*.service.ts', 'src/**/*.repository.ts'], rules: maxLines(250) },
  { files: ['src/**/*.guard.ts', 'src/**/*.pipe.ts', 'src/**/*.util.ts'], rules: maxLines(100) },
);
