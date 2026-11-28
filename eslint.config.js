import js from '@eslint/js';

export default [
    {
        ignores: [
            'node_modules/**',
            'data/**',
            'backups/**',
            'plugins/**',
            'public/lib/**',
            'public/scripts/extensions/third-party/**',
            'public/scripts/extensions/tts/lib/kokoro.web.js',
            '**/*.min.js',
        ],
    },
    {
        ...js.configs.recommended,
        files: ['**/*.js', '**/*.mjs'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
        },
        rules: {
            ...js.configs.recommended.rules,
            'no-async-promise-executor': 'warn',
            'no-constant-binary-expression': 'warn',
            'no-constant-condition': ['error', { checkLoops: false }],
            'no-control-regex': 'off',
            'no-empty': ['error', { allowEmptyCatch: true }],
            'no-irregular-whitespace': 'off',
            'no-undef': 'off',
            'no-unused-private-class-members': 'warn',
            'no-unused-vars': 'off',
            'require-yield': 'warn',
        },
    },
];
