import { beforeEach, describe, expect, it } from 'vitest';
import {
  selectSensitiveDim,
  selectSkinTypeCardDim,
  selectSkipDim,
  selectWriteDim,
  useSignupStore,
} from './signupStore';

const state = () => useSignupStore.getState();

beforeEach(() => {
  useSignupStore.getState().reset();
});

describe('온보딩 상태 머신', () => {
  it('IDLE 에서 시작한다', () => {
    expect(state().onboardingMode).toBe('IDLE');
    expect(state().skinType).toBeNull();
    expect(state().isSensitive).toBe(false);
    expect(state().presetAvoided).toEqual([]);
    expect(state().customAvoided).toEqual([]);
  });

  it('IDLE -> WRITING', () => {
    state().openOnboarding();
    expect(state().onboardingMode).toBe('WRITING');
  });

  it('WRITING 에서 닫으면 IDLE 로 돌아간다', () => {
    state().openOnboarding();
    state().closeOnboarding();
    expect(state().onboardingMode).toBe('IDLE');
  });

  it('닫아도 고른 값은 남는다. 다시 펼치면 그대로다', () => {
    state().openOnboarding();
    state().selectSkinType('DRY');
    state().togglePreset('paraben');
    state().addCustom('라놀린');

    state().closeOnboarding();

    expect(state().skinType).toBe('DRY');
    expect(state().presetAvoided).toEqual(['paraben']);
    expect(state().customAvoided).toEqual(['라놀린']);

    state().openOnboarding();
    expect(state().onboardingMode).toBe('WRITING');
    expect(state().skinType).toBe('DRY');
  });

  it('IDLE -> SKIPPED, 다시 누르면 IDLE 로 토글된다', () => {
    state().skipOnboarding();
    expect(state().onboardingMode).toBe('SKIPPED');

    state().skipOnboarding();
    expect(state().onboardingMode).toBe('IDLE');
  });

  it('WRITING 에서 건너뛰면 SKIPPED 가 된다', () => {
    state().openOnboarding();
    state().skipOnboarding();
    expect(state().onboardingMode).toBe('SKIPPED');
  });

  it('SKIPPED 로 바뀔 때 고른 값이 모두 초기화된다', () => {
    state().openOnboarding();
    state().selectSkinType('OILY');
    state().toggleSensitive();
    state().togglePreset('fragrance');
    state().addCustom('라놀린');

    expect(state().skinType).toBe('OILY');
    expect(state().customAvoided).toEqual(['라놀린']);

    state().skipOnboarding();

    expect(state().onboardingMode).toBe('SKIPPED');
    expect(state().skinType).toBeNull();
    expect(state().isSensitive).toBe(false);
    expect(state().presetAvoided).toEqual([]);
    expect(state().customAvoided).toEqual([]);
  });
});

describe('선택 동작', () => {
  it('피부 타입은 하나만 남는다', () => {
    state().selectSkinType('DRY');
    state().selectSkinType('NORMAL');
    expect(state().skinType).toBe('NORMAL');
  });

  it('민감성은 토글된다', () => {
    state().toggleSensitive();
    expect(state().isSensitive).toBe(true);
    state().toggleSensitive();
    expect(state().isSensitive).toBe(false);
  });

  it('프리셋 성분은 다중 선택되고 다시 누르면 빠진다', () => {
    state().togglePreset('fragrance');
    state().togglePreset('ethanol');
    expect(state().presetAvoided).toEqual(['fragrance', 'ethanol']);

    state().togglePreset('fragrance');
    expect(state().presetAvoided).toEqual(['ethanol']);
  });

  it('직접 입력 성분은 공백을 다듬고 중복을 막는다', () => {
    state().addCustom('  라놀린  ');
    state().addCustom('라놀린');
    state().addCustom('   ');
    expect(state().customAvoided).toEqual(['라놀린']);

    state().removeCustom('라놀린');
    expect(state().customAvoided).toEqual([]);
  });
});

describe('dim 파생 값 네 줄', () => {
  it('건너뛰기 dim 은 WRITING 일 때만', () => {
    expect(selectSkipDim(state())).toBe(false);

    state().openOnboarding();
    expect(selectSkipDim(state())).toBe(true);

    state().skipOnboarding();
    expect(selectSkipDim(state())).toBe(false);
  });

  it('작성하기 dim 은 SKIPPED 일 때만', () => {
    expect(selectWriteDim(state())).toBe(false);

    state().skipOnboarding();
    expect(selectWriteDim(state())).toBe(true);
  });

  it('피부타입 카드는 다른 타입을 골랐을 때만 dim 된다', () => {
    expect(selectSkinTypeCardDim('DRY')(state())).toBe(false);
    expect(selectSkinTypeCardDim('OILY')(state())).toBe(false);

    state().selectSkinType('DRY');
    expect(selectSkinTypeCardDim('DRY')(state())).toBe(false);
    expect(selectSkinTypeCardDim('OILY')(state())).toBe(true);
    expect(selectSkinTypeCardDim('NORMAL')(state())).toBe(true);
  });

  it('민감성은 피부타입을 고르면 dim 되고, 직접 누르면 풀린다', () => {
    expect(selectSensitiveDim(state())).toBe(false);

    state().selectSkinType('COMBINATION');
    expect(selectSensitiveDim(state())).toBe(true);

    state().toggleSensitive();
    expect(selectSensitiveDim(state())).toBe(false);
  });
});
