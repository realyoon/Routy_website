#!/usr/bin/env node
/**
 * 네이버 검색광고 API(키워드 도구)로 제품별 '최근 30일 검색수'를 받아 랭킹을 만든다.
 *
 * 실행 (routy-web 폴더에서):
 *   node scripts/ranking/update-ranking.mjs            실제 호출 (.env.local 의 키 사용)
 *   node scripts/ranking/update-ranking.mjs --mock     가짜 응답으로 계산만 시험
 *
 * 입력:  data/ranking-products.json              제품·키워드 목록 (keywords[0] = 대표)
 * 출력:  data/ranking-history/YYYY-MM-DD.json    그날 키워드별 검색수 기록 (상승률 계산용)
 *        data/ranking.json                       사이트가 읽을 카테고리별 순위
 *        data/ranking-report.csv                 사람이 엑셀로 보는 결과표
 *
 * 비용: 검색광고 API 는 무료다. 비즈머니를 충전하지 않으면 돈이 나갈 수 없다.
 */

import { createHmac } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DATA = join(ROOT, 'data');
const HISTORY = join(DATA, 'ranking-history');

/* ------------------------------------------------------------------ 설정 */

const CONFIG = {
  /** 점수 = 기본(검색수) × LEVEL + 상승률 × MOMENTUM. 합이 1 이 되게 둔다. */
  LEVEL_WEIGHT: 0.7,
  MOMENTUM_WEIGHT: 0.3,
  /** 상승률은 오늘 값과 며칠 전 기록을 비교한다. */
  MOMENTUM_DAYS: 7,
  /** 상승률 상·하한. +200% 이상은 같은 최고점, -50% 이하는 같은 최저점. */
  MOMENTUM_MAX: 2.0,
  MOMENTUM_MIN: -0.5,
  /** 월 검색수가 이보다 적은 제품은 상승률을 주지 않는다(작은 숫자는 크게 흔들림). */
  MOMENTUM_MIN_VOLUME: 1000,
  /** API 가 '< 10' 으로 줄 때 쓸 값. */
  UNDER_10_VALUE: 5,
  /** 한 번에 보낼 키워드 수(키워드 도구 최대 5개)와 호출 사이 대기(ms). */
  BATCH_SIZE: 5,
  DELAY_MS: 1200,
};

/* --------------------------------------------------------------- 유틸 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (k) => k.replace(/\s+/g, '').toUpperCase();
const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date()); // YYYY-MM-DD

function loadEnv() {
  // .env.local 을 읽어 process.env 에 없는 값만 채운다 (GitHub Actions 에서는 Secrets 가 우선).
  const file = join(ROOT, '.env.local');
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

function toCount(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && v.includes('<')) return CONFIG.UNDER_10_VALUE;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/* ------------------------------------------------------ 검색광고 API */

async function callKeywordTool(hints, creds) {
  const path = '/keywordstool';
  const ts = String(Date.now());
  const signature = createHmac('sha256', creds.secret).update(`${ts}.GET.${path}`).digest('base64');
  const url = `https://api.searchad.naver.com${path}?hintKeywords=${encodeURIComponent(hints.join(','))}&showDetail=1`;

  for (let attempt = 1; attempt <= 5; attempt++) {
    const res = await fetch(url, {
      headers: {
        'X-Timestamp': ts,
        'X-API-KEY': creds.apiKey,
        'X-Customer': creds.customerId,
        'X-Signature': signature,
      },
    });
    if (res.status === 429) {
      // 키워드 도구는 호출 제한이 빡빡하다. 점점 오래 쉬고 다시 시도한다.
      await sleep(CONFIG.DELAY_MS * 5 * attempt);
      continue;
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`검색광고 API 오류 ${res.status}: ${body.slice(0, 200)}`);
    }
    return (await res.json()).keywordList ?? [];
  }
  throw new Error('검색광고 API 호출 제한(429)이 계속됩니다. 잠시 후 다시 실행하세요.');
}

/** 가짜 응답: 키워드마다 고정된 값을 만든다 (같은 키워드는 항상 같은 값). */
function mockKeywordTool(hints, dayOffset = 0) {
  return hints.map((h) => {
    let seed = 0;
    for (const ch of h) seed = (seed * 31 + ch.charCodeAt(0)) % 100000;
    const base = (seed % 40000) + 50;
    const drift = 1 + (((seed >> 3) % 21) - 8) / 100 * dayOffset; // 날짜에 따라 조금 변함
    const pc = Math.round(base * 0.2 * drift);
    const mobile = Math.round(base * 0.8 * drift);
    return { relKeyword: h, monthlyPcQcCnt: pc < 10 ? '< 10' : pc, monthlyMobileQcCnt: mobile < 10 ? '< 10' : mobile };
  });
}

/** 모든 키워드의 { 정규화키워드: { pc, mobile, total } } */
async function fetchVolumes(keywords, { mock, creds, mockDayOffset = 0 }) {
  const unique = [...new Map(keywords.map((k) => [norm(k), k.replace(/\s+/g, '')])).values()];
  const result = {};
  for (let i = 0; i < unique.length; i += CONFIG.BATCH_SIZE) {
    const batch = unique.slice(i, i + CONFIG.BATCH_SIZE);
    const list = mock ? mockKeywordTool(batch, mockDayOffset) : await callKeywordTool(batch, creds);
    const wanted = new Set(batch.map(norm));
    for (const row of list) {
      const key = norm(String(row.relKeyword ?? ''));
      if (!wanted.has(key)) continue; // 연관 키워드는 버리고, 보낸 키워드만 쓴다
      const pc = toCount(row.monthlyPcQcCnt);
      const mobile = toCount(row.monthlyMobileQcCnt);
      result[key] = { pc, mobile, total: pc + mobile };
    }
    for (const key of wanted) if (!result[key]) result[key] = { pc: 0, mobile: 0, total: 0, missing: true };
    if (process.stdout.isTTY) process.stdout.write(`\r검색수 조회 ${Math.min(i + CONFIG.BATCH_SIZE, unique.length)}/${unique.length}`);
    if (!mock) await sleep(CONFIG.DELAY_MS);
  }
  process.stdout.write('\n');
  return result;
}

/* ------------------------------------------------------------ 점수 */

function findPastSnapshot(date) {
  // date 기준 MOMENTUM_DAYS 일 전 이전에 남은 가장 가까운 기록
  if (!existsSync(HISTORY)) return null;
  const target = new Date(`${date}T00:00:00+09:00`);
  target.setDate(target.getDate() - CONFIG.MOMENTUM_DAYS);
  const limit = target.toISOString().slice(0, 10);
  const files = readdirSync(HISTORY).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  const pick = files.filter((f) => f.slice(0, 10) <= limit).pop();
  return pick ? JSON.parse(readFileSync(join(HISTORY, pick), 'utf8')) : null;
}

function productVolume(product, volumes) {
  return product.keywords.reduce((sum, k) => sum + (volumes[norm(k)]?.total ?? 0), 0);
}

function score(products, volumes, past) {
  const rows = products.map((p) => {
    const volume = productVolume(p, volumes);
    let momentum = null;
    if (past && volume >= CONFIG.MOMENTUM_MIN_VOLUME) {
      const before = productVolume(p, past.volumes);
      if (before > 0) {
        momentum = Math.min(CONFIG.MOMENTUM_MAX, Math.max(CONFIG.MOMENTUM_MIN, volume / before - 1));
      }
    }
    return { ...p, volume, momentum };
  });

  // 카테고리 안에서 0~100 으로 맞춘다. 검색수는 로그를 씌운다.
  const byCat = Object.groupBy(rows, (r) => r.category);
  for (const list of Object.values(byCat)) {
    const logs = list.map((r) => Math.log10(r.volume + 1));
    const lo = Math.min(...logs);
    const hi = Math.max(...logs);
    const span = CONFIG.MOMENTUM_MAX - CONFIG.MOMENTUM_MIN;
    for (const r of list) {
      r.levelScore = hi > lo ? ((Math.log10(r.volume + 1) - lo) / (hi - lo)) * 100 : 100;
      r.momentumScore = r.momentum === null ? null : ((r.momentum - CONFIG.MOMENTUM_MIN) / span) * 100;
      // 상승률이 없으면(기록 부족·작은 제품) 기본 점수만으로 매긴다.
      r.score =
        r.momentumScore === null
          ? r.levelScore
          : r.levelScore * CONFIG.LEVEL_WEIGHT + r.momentumScore * CONFIG.MOMENTUM_WEIGHT;
    }
    list.sort((a, b) => b.score - a.score || b.volume - a.volume);
    list.forEach((r, i) => (r.rank = i + 1));
  }
  return byCat;
}

/* ------------------------------------------------------------ 출력 */

const round = (n) => (n === null ? null : Math.round(n * 10) / 10);

function writeOutputs(date, catalog, byCat, volumes, hasPast, suffix = '') {
  const ranking = {
    updatedAt: new Date().toISOString(),
    date,
    source: 'naver-searchad-keywordstool',
    momentumIncluded: hasPast,
    weights: { level: CONFIG.LEVEL_WEIGHT, momentum: CONFIG.MOMENTUM_WEIGHT },
    categories: catalog.categories.map((c) => ({
      ...c,
      products: (byCat[c.code] ?? []).map((r) => ({
        rank: r.rank,
        id: r.id,
        brand: r.brand,
        name: r.name,
        monthlySearches: r.volume,
        momentum: r.momentum === null ? null : round(r.momentum * 100), // %
        score: round(r.score),
      })),
    })),
  };
  writeFileSync(join(DATA, `ranking${suffix}.json`),`${JSON.stringify(ranking, null, 2)}\n`);

  // 엑셀용 CSV (BOM 이 있어야 한글이 안 깨진다)
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    ['카테고리', '순위', '제품ID', '브랜드', '제품명', '월 검색수(합)', '상승률(%)', '기본점수', '상승점수', '최종점수', '키워드별 검색수', '검색수 10 미만·없음 키워드'],
  ];
  for (const c of catalog.categories) {
    for (const r of byCat[c.code] ?? []) {
      const detail = r.keywords.map((k) => `${k}: ${volumes[norm(k)]?.total ?? 0}`).join(' / ');
      const weak = r.keywords.filter((k) => (volumes[norm(k)]?.total ?? 0) <= CONFIG.UNDER_10_VALUE * 2).join(' / ');
      lines.push([
        c.name, r.rank, r.id, r.brand.ko, r.name, r.volume,
        r.momentum === null ? '' : round(r.momentum * 100),
        round(r.levelScore), r.momentumScore === null ? '' : round(r.momentumScore), round(r.score),
        detail, weak,
      ]);
    }
  }
  writeFileSync(join(DATA, `ranking-report${suffix}.csv`),`﻿${lines.map((l) => l.map(esc).join(',')).join('\r\n')}\r\n`);
}

/* ------------------------------------------------------------ 실행 */

async function main() {
  const mock = process.argv.includes('--mock');
  loadEnv();
  const creds = {
    apiKey: process.env.NAVER_SEARCHAD_API_KEY,
    secret: process.env.NAVER_SEARCHAD_SECRET_KEY,
    customerId: process.env.NAVER_SEARCHAD_CUSTOMER_ID,
  };
  if (!mock && (!creds.apiKey || !creds.secret || !creds.customerId)) {
    console.error('검색광고 API 키가 없습니다. routy-web/.env.local 에 NAVER_SEARCHAD_API_KEY, NAVER_SEARCHAD_SECRET_KEY, NAVER_SEARCHAD_CUSTOMER_ID 를 넣어 주세요.');
    process.exit(1);
  }

  const catalog = JSON.parse(readFileSync(join(DATA, 'ranking-products.json'), 'utf8'));
  const products = catalog.products.filter((p) => catalog.categories.some((c) => c.code === p.category));
  const keywords = products.flatMap((p) => p.keywords);
  const date = today();

  const volumes = await fetchVolumes(keywords, { mock, creds });
  if (!mock) {
    mkdirSync(HISTORY, { recursive: true });
    writeFileSync(join(HISTORY, `${date}.json`), `${JSON.stringify({ date, volumes }, null, 2)}\n`);
  }

  // 가짜 실행에서는 '7일 전 기록'도 가짜로 만들어 상승률 계산까지 시험한다.
  const past = mock ? { volumes: await fetchVolumes(keywords, { mock, creds, mockDayOffset: -1 }) } : findPastSnapshot(date);
  const byCat = score(products, volumes, past);
  writeOutputs(date, catalog, byCat, volumes, Boolean(past), mock ? '.mock' : '');

  const missing = Object.values(volumes).filter((v) => v.missing).length;
  console.log(`완료: 제품 ${products.length}개, 키워드 ${Object.keys(volumes).length}개 (응답 없음 ${missing}개), 상승률 ${past ? '포함' : '미포함(7일 기록 쌓이는 중)'}`);
  for (const c of catalog.categories) {
    const top = (byCat[c.code] ?? []).slice(0, 3).map((r) => `${r.rank}. ${r.brand.ko} ${r.name}`);
    console.log(`  [${c.name}] ${top.join('  |  ')}`);
  }
  if (mock) console.log('※ --mock 실행: 가짜 숫자라 순위에 의미 없음. 결과는 ranking.mock.json / ranking-report.mock.csv 에만 저장했습니다.');
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
