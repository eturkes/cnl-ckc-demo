#!/usr/bin/env node
// Stub (red witness): every export throws.
const stub = () => {
  throw new Error('stub');
};
export const files = stub;
export const digest = stub;
export const armClosure = stub;
export const closureDigest = stub;
export const identityHex = stub;
export const movedParts = stub;
export const runIdentity = stub;
export const recordProblems = stub;
import { fileURLToPath } from 'node:url';
if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(3);
