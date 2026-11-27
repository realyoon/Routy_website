'use client';

import { forwardRef, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { authApi, BackendError } from '@/lib/api';
import clsx from 'clsx';
import Input from '@/components/ui/Input';
import type { AuthErrorKey } from '@/i18n/types';
import { formatMmSs, getRemainingSec } from '@/lib/auth/demoVerification';
import { emailSchema } from '@/lib/validation/auth';
import { selectIsCodeLocked, useEmailVerifyStore } from '@/stores/emailVerifyStore';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow-primary focus-visible:ring-offset-2';

// 주 버튼(발송·재발송·인증 완료) — 아이디 칸의 중복확인 버튼과 같은 모양이다.
const PRIMARY_BUTTON = clsx(
  'touch-target ui-transition hover-fade h-[48px] shrink-0 rounded-[14px] bg-glow-primary px-[18px] text-[13.5px] font-bold text-glow-ink whitespace-nowrap',
  FOCUS_RING,
);

// 보조 버튼(확인) — 연핑크 서페이스 + 핑크 글자.
const SECONDARY_BUTTON = clsx(
  'touch-target ui-transition hover-fade h-[48px] shrink-0 rounded-[14px] border border-glow-primary/30 bg-glow-surface px-[18px] text-[13.5px] font-bold text-glow-primary',
  FOCUS_RING,
);

// 비활성 버튼은 흐리게 하고 클릭을 받지 않는다.
const DISABLED_BUTTON = 'dimmed disabled:pointer-events-none disabled:cursor-not-allowed';

// 화면에 따로 안내하는 발송 오류. 그 밖의 오류는 EMAIL_SEND_FAILED 문구로 보여 준다.
const SEND_ERROR_CODES = ['EMAIL_TAKEN', 'RATE_LIMITED', 'CODE_RESEND_TOO_SOON', 'EMAIL_SEND_FAILED', 'network'];

// 확인 오류 코드 → 화면 상태. 틀렸거나(횟수 초과·발송 기록 없음 포함) 만료면 재발송해야 다시 할 수 있다.
const CHECK_RESULT: Record<string, 'wrong' | 'expired'> = {
  CODE_MISMATCH: 'wrong',
  TOO_MANY_ATTEMPTS: 'wrong',
  VERIFICATION_NOT_FOUND: 'wrong',
  CODE_EXPIRED: 'expired',
};

interface EmailVerifyFieldProps {
  /** 부모가 가입을 시도했는데 아직 인증 전이면 true. 이메일 칸에 안내를 띄운다. */
  required?: boolean;
}

/**
 * 회원가입 이메일 인증 칸. 코드 발송과 확인은 서버(/api/auth/email/send, /api/auth/email/verify)가 한다.
 * 상태는 전부 emailVerifyStore 에 있어서 언어를 바꿔 다시 마운트돼도 이어진다.
 * ref 는 이메일 <input> 에 붙는다(부모가 포커스·스크롤에 쓴다).
 */
const EmailVerifyField = forwardRef<HTMLInputElement, EmailVerifyFieldProps>(function EmailVerifyField(
  { required = false },
  ref,
) {
  const t = useTranslations('auth.signup');
  const tError = useTranslations('auth.errors');

  const email = useEmailVerifyStore((s) => s.email);
  const status = useEmailVerifyStore((s) => s.status);
  const sentAt = useEmailVerifyStore((s) => s.sentAt);
  const code = useEmailVerifyStore((s) => s.code);
  const setEmail = useEmailVerifyStore((s) => s.setEmail);
  const markSent = useEmailVerifyStore((s) => s.markSent);
  const setCode = useEmailVerifyStore((s) => s.setCode);
  const finishCheck = useEmailVerifyStore((s) => s.finishCheck);
  const expire = useEmailVerifyStore((s) => s.expire);
  const codeLocked = useEmailVerifyStore(selectIsCodeLocked);

  const [formatError, setFormatError] = useState<AuthErrorKey | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const locale = useLocale();

  const isVerified = status === 'verified';
  // 발송한 적이 있고 인증 전이면 만료 카운트를 위해 시계를 돌린다.
  const ticking = sentAt !== null && !isVerified;

  useEffect(() => {
    if (!ticking) return;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      const state = useEmailVerifyStore.getState();
      if (state.status === 'sent' && getRemainingSec(state.sentAt, current) === 0) expire();
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [ticking, sentAt, expire]);

  const codeLeft = getRemainingSec(sentAt, now);
  // 재발송 대기 시간은 두지 않는다. 인증 전이면 언제든 다시 보낼 수 있다.
  const sendDisabled = isVerified || sending;

  const sendLabel = isVerified
    ? t('emailVerify.verified')
    : sending
      ? t('emailVerify.sending')
      : status === 'idle'
      ? t('emailVerify.send')
      : t('emailVerify.resend');

  const onSend = async () => {
    if (sending) return;
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setFormatError(parsed.error.issues[0].message as AuthErrorKey);
      return;
    }
    setFormatError(null);
    setSendError(null);
    setSending(true);
    try {
      // 백엔드가 인증 코드를 만들어 메일로 보낸다. 성공하면 발송 시각부터 10분을 센다.
      const { token } = await authApi.sendVerificationEmail(email.trim(), locale);
      markSent(Date.now(), token);
    } catch (error) {
      const code = error instanceof BackendError ? error.code : 'network';
      setSendError(SEND_ERROR_CODES.includes(code) ? code : 'EMAIL_SEND_FAILED');
    } finally {
      setSending(false);
    }
  };

  const onConfirm = async () => {
    if (codeLocked || checking) return;
    if (getRemainingSec(sentAt, Date.now()) === 0) {
      expire();
      return;
    }
    setCheckError(null);
    setChecking(true);
    try {
      await authApi.verifyEmail(email.trim(), code, useEmailVerifyStore.getState().token);
      finishCheck('success');
    } catch (error) {
      const errorCode = error instanceof BackendError ? error.code : 'network';
      const result = CHECK_RESULT[errorCode];
      if (result) finishCheck(result);
      // 서버에 닿지 못했거나 요청이 너무 많으면 잠그지 않고 안내만 띄운다. 같은 코드로 다시 누를 수 있다.
      else setCheckError(errorCode === 'RATE_LIMITED' ? 'RATE_LIMITED' : 'network');
    } finally {
      setChecking(false);
    }
  };

  const emailError = formatError
    ? tError(formatError)
    : sendError
      ? t(`emailVerify.sendErrors.${sendError}`)
      : required && !isVerified
      ? t('emailVerify.required')
      : undefined;

  const codeError = checkError
    ? t(`emailVerify.sendErrors.${checkError}`)
    : status === 'failed'
      ? t('emailVerify.fail')
      : status === 'expired'
        ? t('emailVerify.expired')
        : undefined;

  return (
    <div className="flex flex-col">
      <Input
        ref={ref}
        label={t('fields.email.label')}
        placeholder={t('fields.email.placeholder')}
        type="email"
        autoComplete="email"
        inputMode="email"
        value={email}
        readOnly={isVerified}
        dim={isVerified}
        onChange={(event) => {
          setFormatError(null);
          setSendError(null);
          setEmail(event.target.value);
        }}
        error={emailError}
        trailing={
          <button
            type="button"
            onClick={onSend}
            disabled={sendDisabled}
            className={clsx(PRIMARY_BUTTON, sendDisabled && DISABLED_BUTTON)}
          >
            {sendLabel}
          </button>
        }
      />

      {status !== 'idle' ? (
        <div className="relative mt-[10px]">
          <Input
            aria-label={t('emailVerify.codeLabel')}
            placeholder={t('emailVerify.codePlaceholder')}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            disabled={codeLocked}
            // 인증 성공만 줄 전체를 흐린다. 실패·시간 초과는 빨간 안내가 약해지지 않게 흐리지 않는다.
            dim={isVerified}
            onChange={(event) => {
              setCheckError(null);
              setCode(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              // 회원가입 폼 전체가 제출되지 않게 막고 확인만 누른다.
              event.preventDefault();
              onConfirm();
            }}
            error={codeError}
            success={isVerified ? t('emailVerify.success') : undefined}
            trailing={
              <button
                type="button"
                onClick={onConfirm}
                disabled={codeLocked || checking}
                className={clsx(SECONDARY_BUTTON, (codeLocked || checking) && DISABLED_BUTTON)}
              >
                {t('emailVerify.confirm')}
              </button>
            }
          />

          {status === 'sent' ? (
            <span
              className={clsx(
                'absolute bottom-0 right-0 text-[13px] font-bold leading-[19px] tabular-nums',
                codeLeft <= 60 ? 'text-glow-danger' : 'text-glow-primary',
              )}
            >
              <span className="sr-only">{t('emailVerify.timeLeft')} </span>
              {formatMmSs(codeLeft)}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});

export default EmailVerifyField;
