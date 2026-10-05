const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expo,
  {
    rules: {
      // Os carregamentos de dados chamam funções assíncronas (setState só depois do await); a regra acusa falso positivo.
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  { ignores: ['dist/*', '.expo/*', 'node_modules/*'] },
]);
