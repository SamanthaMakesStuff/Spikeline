import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const norm = (s: string) => s.replace(/;\s*frame-ancestors 'none'/, '').trim();

describe('hosting config', () => {
  it('keeps the CSP header file in step with the CSP meta tag built into the page', () => {
    const vite = readFileSync('vite.config.ts', 'utf8').match(/const CSP =\s*\n?\s*"([^"]+)"/)?.[1];
    const header = readFileSync('public/_headers', 'utf8').match(/Content-Security-Policy: (.+)/)?.[1];
    expect(vite).toBeTruthy();
    expect(norm(header!)).toBe(norm(vite!));
  });

  it('never allows other origins to load scripts, fonts or connections', () => {
    const header = readFileSync('public/_headers', 'utf8');
    expect(header).not.toMatch(/https?:\/\//);
    expect(header).not.toContain('*.');
    expect(header).toContain("frame-ancestors 'none'");
  });
});
