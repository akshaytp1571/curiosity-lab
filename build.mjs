import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.dirname(fileURLToPath(import.meta.url));

export function bundleHtml({ shell, css, engine, app }) {
  for (const marker of ['<!-- LAB_STYLES -->', '<!-- LAB_SCRIPT -->']) {
    const count = shell.split(marker).length - 1;
    if (count !== 1) throw new Error('Expected exactly one ' + marker + ' in src/shell.html; found ' + count + '.');
  }
  const bundledEngine = engine.replace(/^export\s+(?=(?:const|let|var|function|class)\s)/gm, '');
  const bundledApp = app.replace(/^import\s+.*?from\s+['"].*?['"];?\s*$/gm, '');
  // Callback replacements preserve literal $&, $$, and similar source sequences.
  return shell.replace('<!-- LAB_STYLES -->', () => '<style>\n' + css + '\n</style>').replace('<!-- LAB_SCRIPT -->', () => '<script type="module">\n' + bundledEngine + '\n' + bundledApp + '\n</script>');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [shell, css, engine, app] = await Promise.all(['src/shell.html', 'src/styles.css', 'src/experiments.js', 'src/main.js'].map(file => readFile(path.join(root, file), 'utf8')));
  const html = bundleHtml({ shell, css, engine, app });
  await writeFile(path.join(root, 'index.html'), html);
  console.log('Built index.html (' + (Buffer.byteLength(html)/1024).toFixed(1) + ' KB). No external dependencies.');
}
