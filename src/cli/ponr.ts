// Dispatcher only. `ponr <name> ...` loads commands/<name>.ts by file name.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { redactString } from '../core/redact';

async function main(): Promise<number> {
  const [name, ...rest] = process.argv.slice(2);
  if (!name || name === '--help' || name === '-h') {
    process.stdout.write('PONR — Measure. Reason. Simulate. Verify.\nUsage: npm run ponr -- <command> [options]\nSee docs/README for the command list.\n');
    return name ? 0 : 1;
  }
  if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error(`invalid command name "${name}"`);
  const file = resolve(import.meta.dirname, 'commands', `${name}.ts`);
  if (!existsSync(file)) throw new Error(`unknown command "${name}"`);
  const mod = (await import(pathToFileURL(file).href)) as { run?: (args: string[]) => Promise<number | void> };
  if (typeof mod.run !== 'function') throw new Error(`command "${name}" has no run()`);
  const code = await mod.run(rest);
  return typeof code === 'number' ? code : 0;
}

main().then((c) => { process.exitCode = c; }, (e: unknown) => {
  process.stderr.write(`error: ${redactString(e instanceof Error ? e.message : String(e))}\n`);
  process.exitCode = 1;
});
