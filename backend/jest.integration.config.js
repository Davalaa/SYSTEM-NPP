/** Config Jest terpisah untuk integration test (nyambung ke database test
 * sungguhan) — dipisah dari `npm test` biasa (yang pakai mock, cepat, tanpa
 * DB) supaya keduanya bisa dipakai sesuai kebutuhan:
 *   npm test              -> unit test cepat, tanpa database
 *   npm run test:integration -> integration test nyata ke database test
 */
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.int-spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/../test/integration/jest.setup.ts'],
  testTimeout: 30000,
};
