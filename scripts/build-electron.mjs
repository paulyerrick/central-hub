import * as esbuild from 'esbuild';

const watch = process.argv.includes('--watch');

const shared = {
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  external: ['electron'],
  sourcemap: true,
};

const entries = [
  { entryPoints: ['electron/main.ts'], outfile: 'dist-electron/main.cjs' },
  { entryPoints: ['electron/preload.ts'], outfile: 'dist-electron/preload.cjs' },
];

if (watch) {
  const contexts = await Promise.all(
    entries.map(cfg => esbuild.context({ ...shared, ...cfg })),
  );
  await Promise.all(contexts.map(ctx => ctx.watch()));
  console.log('[electron] watching main & preload...');
} else {
  await Promise.all(entries.map(cfg => esbuild.build({ ...shared, ...cfg })));
  console.log('[electron] built main & preload');
}
