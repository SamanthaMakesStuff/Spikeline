import { BUILD_ID } from '../config';
import type { Settings } from '../storage/schema';
import { getRecentErrors } from './errors';

/**
 * The details a bug report carries about the page. This is a fixed list on purpose: no answers, notes, name,
 * backup, profile or link contents. The route has no query string, so a shared Spikeprint link is never included.
 */
export interface ReportContext {
  route: string;
  pageTitle: string;
  time: string;
  build: string;
  viewport: string;
  screen: string;
  pixelRatio: number;
  browser: string;
  language: string;
  colours: string;
  background: string;
  font: string;
  textSize: number;
  lineSpacing: string;
  letterSpacing: string;
  motion: string;
  layout: string;
  reducedMotion: boolean;
  forcedColors: boolean;
  colourScheme: string;
  online: boolean;
  canSave: boolean;
  exampleData: boolean;
  answeredItems: number;
  recentErrors: string[];
}

export interface ContextInput {
  /** The in-app route from the router (never includes a query string). */
  route: string;
  settings: Settings;
  canSave: boolean;
  exampleData: boolean;
  answeredItems: number;
}

const media = (q: string) => !!window.matchMedia?.(q).matches;

export function collectContext({ route, settings, canSave, exampleData, answeredItems }: ContextInput): ReportContext {
  return {
    route: route.split('?')[0],
    pageTitle: document.title,
    time: new Date().toISOString(),
    build: BUILD_ID,
    viewport: `${window.innerWidth}×${window.innerHeight}`,
    screen: `${window.screen.width}×${window.screen.height}`,
    pixelRatio: window.devicePixelRatio,
    browser: navigator.userAgent.slice(0, 200),
    language: navigator.language,
    colours: settings.colours,
    background: settings.background,
    font: settings.font,
    textSize: settings.textSize,
    lineSpacing: settings.lineSpacing,
    letterSpacing: settings.letterSpacing,
    motion: settings.motion,
    layout: settings.layout,
    reducedMotion: media('(prefers-reduced-motion: reduce)'),
    forcedColors: media('(forced-colors: active)'),
    colourScheme: media('(prefers-color-scheme: dark)') ? 'dark' : 'light',
    online: navigator.onLine,
    canSave,
    exampleData,
    answeredItems,
    recentErrors: getRecentErrors(),
  };
}

const LABELS: Record<string, string> = {
  route: 'Page', pageTitle: 'Page title', time: 'Time', build: 'App version', viewport: 'Window size', screen: 'Screen size',
  pixelRatio: 'Pixel ratio', browser: 'Browser', language: 'Language', colours: 'Colours', background: 'Background', font: 'Font',
  textSize: 'Text size (%)', lineSpacing: 'Line spacing', letterSpacing: 'Letter spacing', motion: 'Gentle motion', layout: 'Questions per screen',
  reducedMotion: 'Device asks for less motion', forcedColors: 'High contrast mode', colourScheme: 'Device colour scheme', online: 'Online',
  canSave: 'Browser can save', exampleData: 'Using example data', answeredItems: 'Number of questions answered (not the answers)', recentErrors: 'Recent errors on the page',
};

/** The same details, as plain rows, so the form can show people exactly what will be sent. */
export function describeContext(ctx: ReportContext): [string, string][] {
  return (Object.keys(ctx) as (keyof ReportContext)[]).map((k) => {
    const v = ctx[k];
    const text = Array.isArray(v) ? (v.length ? v.join(' | ') : 'None') : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v);
    return [LABELS[k] ?? k, text];
  });
}
