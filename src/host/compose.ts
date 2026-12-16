import type { PluginLoader } from './loader/PluginLoader.js';

export async function compose(loader: PluginLoader): Promise<void> {
  await loader.code(new URL('../../plugins/command-stats/index.js', import.meta.url),
    () => import('../../plugins/command-stats/index.js'));
  await loader.code(new URL('../../plugins/command-dir/index.js', import.meta.url),
    () => import('../../plugins/command-dir/index.js'));
  await loader.code(new URL('../../plugins/shape-box/index.js', import.meta.url),
    () => import('../../plugins/shape-box/index.js'));
  await loader.code(new URL('../../plugins/tree-star/index.js', import.meta.url),
    () => import('../../plugins/tree-star/index.js'));
  await loader.code(new URL('../../plugins/tree-box/index.js', import.meta.url),
    () => import('../../plugins/tree-box/index.js'));
}
