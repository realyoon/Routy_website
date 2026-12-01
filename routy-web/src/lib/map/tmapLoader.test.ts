import { afterEach, describe, expect, it, vi } from 'vitest';
import { pinIcon } from './pinIcon';
import { scriptSources } from './tmapLoader';

describe('scriptSources', () => {
  it('pulls script src values out of document.write HTML', () => {
    const html =
      '<script type="text/javascript" src="https://topopentile1.tmap.co.kr/scriptSDKV2/tmapjs2.min.js?version=1"></script>' +
      "<script src='https://example.com/b.js'></script><div>no</div>";
    expect(scriptSources(html)).toEqual([
      'https://topopentile1.tmap.co.kr/scriptSDKV2/tmapjs2.min.js?version=1',
      'https://example.com/b.js',
    ]);
  });
});

describe('pinIcon', () => {
  it('makes an SVG data URL with the escaped label', () => {
    const url = pinIcon('<1>', '#FF70B8', '#252530', 30);
    expect(url.startsWith('data:image/svg+xml')).toBe(true);
    const svg = decodeURIComponent(url.split(',')[1]);
    expect(svg).toContain('&lt;1&gt;');
    expect(svg).toContain('width="30"');
  });
});

/*
 * 로더가 document.write 로 끼워 넣는 SDK 스크립트를 가로채 직접 붙이는지 확인한다.
 * 테스트 환경에 DOM 이 없어서 window·document 를 흉내 낸다.
 */
describe('loadTmap', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('loads the scripts the loader writes and resolves Tmapv2', async () => {
    const appended: string[] = [];
    const fakeWindow: { Tmapv2?: unknown } = {};
    const fakeDocument = {
      write: vi.fn(),
      createElement: () => ({ src: '', async: true, onload: null as null | (() => void), onerror: null }),
      head: {
        appendChild(script: { src: string; onload: () => void }) {
          appended.push(script.src);
          if (script.src.includes('apis.openapi.sk.com')) {
            // 로더: SDK 스크립트를 document.write 로 쓴다
            fakeDocument.write('<script src="https://tile.example/tmapjs2.min.js"></script>');
          } else {
            fakeWindow.Tmapv2 = { Map: function Map() {} };
          }
          queueMicrotask(() => script.onload());
        },
      },
    };
    const originalWrite = fakeDocument.write;
    vi.stubGlobal('window', fakeWindow);
    vi.stubGlobal('document', fakeDocument);

    const { loadTmap } = await import('./tmapLoader');
    const tmap = await loadTmap('KEY');

    expect(appended).toEqual([
      'https://apis.openapi.sk.com/tmap/jsv2?version=1&appKey=KEY',
      'https://tile.example/tmapjs2.min.js',
    ]);
    expect(tmap).toBe(fakeWindow.Tmapv2);
    expect(fakeDocument.write).toBe(originalWrite); // 가로챈 document.write 를 되돌렸다
    expect(originalWrite).not.toHaveBeenCalled();
  });

  it('returns null without a key', async () => {
    const { loadTmap } = await import('./tmapLoader');
    expect(loadTmap('')).toBeNull();
  });
});
