import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, lstatSync, readlinkSync } from 'node:fs';
import { resolve } from 'node:path';

const PACK_PATH = resolve(__dirname, '../../src/templates/docker/PRODSTARS.md');
const SYMLINK_PATH = resolve(__dirname, '../../examples/docker/PRODSTARS.md');

let raw: string;
let frontmatter: string;
let body: string;

beforeAll(() => {
  raw = readFileSync(PACK_PATH, 'utf8');
  const match = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) {
    throw new Error('Docker pack is missing YAML frontmatter delimiters');
  }
  frontmatter = match[1];
  body = match[2];
});

describe('Docker first-party pack — structural smoke test', () => {
  it('declares the v1.0 schema', () => {
    expect(frontmatter).toMatch(/^schema:\s*prodstars\/v1\.0\s*$/m);
  });

  it('declares product, version, and updated date', () => {
    expect(frontmatter).toMatch(/^product:\s*"docker-security"\s*$/m);
    expect(frontmatter).toMatch(/^version:\s*"\d+\.\d+\.\d+"\s*$/m);
    expect(frontmatter).toMatch(/^updated:\s*"\d{4}-\d{2}-\d{2}"\s*$/m);
  });

  it('defines the four expected custom domains', () => {
    for (const id of [
      'x-docker-image',
      'x-docker-runtime',
      'x-docker-secrets',
      'x-docker-supplychain',
    ]) {
      expect(frontmatter).toContain(`- id: ${id}`);
    }
  });

  it('ships at least 15 checks', () => {
    const checkIds = frontmatter.match(/^\s{6}- id:\s*x-docker-/gm) ?? [];
    expect(checkIds.length).toBeGreaterThanOrEqual(15);
  });

  it('every check has severity, weight.developer, eval, and pass_score', () => {
    const checkBlocks = frontmatter.split(/^\s{6}- id:\s*/m).slice(1);
    expect(checkBlocks.length).toBeGreaterThanOrEqual(15);
    for (const block of checkBlocks) {
      expect(block).toMatch(/^\s*severity:\s*(critical|high|medium|low|info)\s*$/m);
      expect(block).toMatch(/weight:\s*\{\s*developer:\s*\d+/);
      expect(block).toMatch(/^\s*eval:/m);
      expect(block).toMatch(/^\s*pass_score:\s*\d+\s*$/m);
    }
  });

  it('every check uses a known eval method', () => {
    const known = new Set([
      'env_var', 'command', 'file_exists', 'file_contains',
      'port_open', 'http_status', 'semver', 'manual', 'custom',
      'api_call', 'dns_resolve', 'cert_expiry', 'container_image', 'registry_check',
    ]);
    const methods = [...frontmatter.matchAll(/^\s*method:\s*(\S+)/gm)].map((m) => m[1]);
    expect(methods.length).toBeGreaterThan(0);
    for (const m of methods) {
      expect(known.has(m), `unknown eval method: ${m}`).toBe(true);
    }
  });

  it('every check uses a known operator or alias', () => {
    const known = new Set([
      'eq', 'neq', 'gt', 'gte', 'lt', 'lte',
      'contains', 'not_contains', 'matches', 'not_matches',
      'exists', 'not_exists',
      'equals', '==', 'not_equals', '!=', '>', '>=', '<', '<=',
      'includes', 'excludes', 'regex', 'not_regex',
    ]);
    const ops = [...frontmatter.matchAll(/^\s*operator:\s*(\S+)/gm)].map((m) => m[1]);
    expect(ops.length).toBeGreaterThan(0);
    for (const op of ops) {
      expect(known.has(op), `unknown operator: ${op}`).toBe(true);
    }
  });

  it('every check is tagged unimplemented-eval until P3 lands', () => {
    const checkBlocks = frontmatter.split(/^\s{6}- id:\s*/m).slice(1);
    for (const block of checkBlocks) {
      expect(block).toMatch(/tags:\s*\[[^\]]*"unimplemented-eval"/);
    }
  });

  it('every critical check has a remediation block', () => {
    const checkBlocks = frontmatter.split(/^\s{6}- id:\s*/m).slice(1);
    const criticalBlocks = checkBlocks.filter((b) => /severity:\s*critical/.test(b));
    expect(criticalBlocks.length).toBeGreaterThan(0);
    for (const block of criticalBlocks) {
      expect(block).toMatch(/^\s*remediation:/m);
      expect(block).toMatch(/^\s*summary:/m);
    }
  });

  it('document body has a top-level heading and a Status section', () => {
    expect(body).toMatch(/^# ProdStars: Docker security pack/m);
    expect(body).toMatch(/^## Status/m);
  });

  it('examples/docker/PRODSTARS.md is a symlink to the canonical pack', () => {
    const stat = lstatSync(SYMLINK_PATH);
    expect(stat.isSymbolicLink()).toBe(true);
    const target = readlinkSync(SYMLINK_PATH);
    expect(target).toBe('../../src/templates/docker/PRODSTARS.md');
  });
});
