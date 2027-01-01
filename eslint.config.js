import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['**/dist/', '**/.wrangler/', '**/.turbo/', '**/worker-configuration.d.ts'] },
  js.configs.recommended,
  tseslint.configs.strict,
  { files: ['**/*.tsx', '**/use*.ts'], ...reactHooks.configs.flat.recommended },
)
