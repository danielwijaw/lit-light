// typescript-eslint belum mendukung TS 7 (https://github.com/typescript-eslint/typescript-eslint/issues/10940):
// rantai lint memakai API TS 6 sendiri, sementara proyek (tsc, Next) tetap di TS 7. Hapus file ini bila
// typescript-eslint sudah mendukung TS >=7.1.
const LINT_CHAIN = /^(typescript-eslint|@typescript-eslint\/.+|ts-api-utils|eslint-config-next)$/

module.exports = {
  hooks: {
    readPackage(pkg) {
      if (LINT_CHAIN.test(pkg.name) && pkg.peerDependencies?.typescript) {
        delete pkg.peerDependencies.typescript
        pkg.dependencies = { ...pkg.dependencies, typescript: 'npm:typescript@^6.0.3' }
      }
      return pkg
    },
  },
}
