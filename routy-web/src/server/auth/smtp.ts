import { randomUUID } from 'node:crypto';
import tls from 'node:tls';

/**
 * Gmail SMTP(465, TLS)로 글자 메일 한 통을 보낸다. Node 내장 tls 만 쓴다(라이브러리 추가 없음).
 *
 * 필요한 환경변수(서버 전용, NEXT_PUBLIC_ 붙이지 않음):
 *   GMAIL_ADDRESS  보내는 Gmail 주소
 *   GMAIL_PASSWORD Google 앱 비밀번호 16자(띄어쓰기는 무시)
 */

const HOST = 'smtp.gmail.com';
const PORT = 465;
const TIMEOUT_MS = 10_000;

export interface MailConfig {
  address: string;
  password: string;
}

export function mailConfig(): MailConfig | null {
  const address = process.env.GMAIL_ADDRESS?.trim() ?? '';
  const password = (process.env.GMAIL_PASSWORD ?? '').replace(/\s/g, '');
  return address && password ? { address, password } : null;
}

const b64 = (text: string) => Buffer.from(text, 'utf8').toString('base64');

/** 한글 제목은 RFC 2047 방식(=?UTF-8?B?...?=)으로 싣는다. */
const encodeHeader = (text: string) => `=?UTF-8?B?${b64(text)}?=`;

/** 본문은 base64 로 76자마다 줄을 나눈다. 점(.)으로 시작하는 줄이 생기지 않아 SMTP 끝 표시와 섞이지 않는다. */
export function buildMessage(from: string, to: string, subject: string, text: string, now = new Date()): string {
  if (/[\r\n]/.test(from + to)) throw new Error('header injection');
  const body = b64(text.replace(/\r?\n/g, '\r\n')).replace(/.{1,76}/g, '$&\r\n');
  return [
    `From: Routy <${from}>`,
    `To: <${to}>`,
    `Subject: ${encodeHeader(subject)}`,
    `Date: ${now.toUTCString()}`,
    `Message-ID: <${randomUUID()}@routy>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    body,
  ].join('\r\n');
}

interface Reply {
  code: number;
  text: string;
}

/** 서버 응답을 줄 단위로 모아, 여러 줄 응답("250-...")이 끝나는 줄("250 ...")에서 하나로 돌려준다. */
function replyReader(socket: tls.TLSSocket) {
  let buffer = '';
  let lines: string[] = [];
  const ready: Reply[] = [];
  const waiting: Array<{ resolve: (r: Reply) => void; reject: (e: Error) => void }> = [];

  socket.on('data', (chunk: Buffer) => {
    buffer += chunk.toString('utf8');
    let index: number;
    while ((index = buffer.indexOf('\r\n')) >= 0) {
      const line = buffer.slice(0, index);
      buffer = buffer.slice(index + 2);
      lines.push(line);
      if (/^\d{3} /.test(line) || /^\d{3}$/.test(line)) {
        const reply = { code: Number(line.slice(0, 3)), text: lines.join('\n') };
        lines = [];
        const next = waiting.shift();
        if (next) next.resolve(reply);
        else ready.push(reply);
      }
    }
  });

  const failAll = (error: Error) => {
    while (waiting.length) waiting.shift()?.reject(error);
  };
  socket.on('error', failAll);
  socket.on('close', () => failAll(new Error('connection closed')));

  return () =>
    new Promise<Reply>((resolve, reject) => {
      const reply = ready.shift();
      if (reply) resolve(reply);
      else waiting.push({ resolve, reject });
    });
}

export class SmtpError extends Error {
  constructor(
    readonly step: string,
    readonly code: number,
  ) {
    super(`smtp ${step} failed (${code})`);
    this.name = 'SmtpError';
  }
}

export async function sendMail(config: MailConfig, to: string, subject: string, text: string): Promise<void> {
  const socket = tls.connect({ host: HOST, port: PORT, servername: HOST });
  socket.setTimeout(TIMEOUT_MS, () => socket.destroy(new Error('smtp timeout')));
  const next = replyReader(socket);

  const expect = async (step: string, ok: number[]) => {
    const reply = await next();
    if (!ok.includes(reply.code)) throw new SmtpError(step, reply.code);
  };
  const send = (step: string, line: string, ok: number[]) => {
    socket.write(`${line}\r\n`);
    return expect(step, ok);
  };

  try {
    await expect('greeting', [220]);
    await send('ehlo', 'EHLO routy', [250]);
    await send('auth', 'AUTH LOGIN', [334]);
    await send('auth-user', b64(config.address), [334]);
    await send('auth-pass', b64(config.password), [235]);
    await send('mail-from', `MAIL FROM:<${config.address}>`, [250]);
    await send('rcpt-to', `RCPT TO:<${to}>`, [250, 251]);
    await send('data', 'DATA', [354]);
    await send('message', `${buildMessage(config.address, to, subject, text)}\r\n.`, [250]);
    socket.write('QUIT\r\n');
  } finally {
    socket.end();
  }
}
