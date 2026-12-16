import { CliApplication } from './CliApplication.js';

const app = new CliApplication();
await app.configure(process.argv.slice(2), message => process.stdout.write(message + '\n'));
await app.createRepl(process.stdin, process.stdout, Boolean(process.stdin.isTTY && process.stdout.isTTY)).run();
