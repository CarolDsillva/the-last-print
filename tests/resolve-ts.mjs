// Lets Node resolve extensionless relative imports (Lens Studio style) to .ts files.
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
const EXT = ['.ts', '.js', '.mjs', '.cjs', '.mts', '.cts'];
export async function resolve(spec, ctx, next) {
  const relative = spec.startsWith('./') || spec.startsWith('../');
  if (relative && !EXT.some(e => spec.endsWith(e))) return next(spec + '.ts', ctx);
  return next(spec, ctx);
}`));
