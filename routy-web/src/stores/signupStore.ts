import { create } from 'zustand';
import type { AllergenCode, SkinTypeCode } from '@/i18n/types';

export type OnboardingMode = 'IDLE' | 'WRITING' | 'SKIPPED';

export interface SignupState {
  onboardingMode: OnboardingMode;
  skinType: SkinTypeCode | null;
  isSensitive: boolean;
  presetAvoided: AllergenCode[];
  customAvoided: string[];

  openOnboarding: () => void;
  closeOnboarding: () => void;
  skipOnboarding: () => void;
  selectSkinType: (type: SkinTypeCode) => void;
  toggleSensitive: () => void;
  togglePreset: (key: AllergenCode) => void;
  addCustom: (name: string) => void;
  removeCustom: (name: string) => void;
  reset: () => void;
}

const INITIAL = {
  onboardingMode: 'IDLE' as OnboardingMode,
  skinType: null as SkinTypeCode | null,
  isSensitive: false,
  presetAvoided: [] as AllergenCode[],
  customAvoided: [] as string[],
};

/** 건너뛰면 이미 고른 값은 남기지 않는다. 제출 시 빈 값으로 나가야 하기 때문이다. */
const CLEARED_SELECTION = {
  skinType: null,
  isSensitive: false,
  presetAvoided: [] as AllergenCode[],
  customAvoided: [] as string[],
};

export const useSignupStore = create<SignupState>((set) => ({
  ...INITIAL,

  openOnboarding: () => set({ onboardingMode: 'WRITING' }),

  /**
   * 작성하기를 다시 눌러 접는다.
   * 건너뛰기와 달리 이미 고른 값은 지우지 않는다. 다시 펼치면 그대로 남아 있다.
   */
  closeOnboarding: () => set({ onboardingMode: 'IDLE' }),

  skipOnboarding: () =>
    set((state) =>
      state.onboardingMode === 'SKIPPED'
        ? { onboardingMode: 'IDLE' }
        : { onboardingMode: 'SKIPPED', ...CLEARED_SELECTION },
    ),

  selectSkinType: (type) => set({ skinType: type }),

  toggleSensitive: () => set((state) => ({ isSensitive: !state.isSensitive })),

  togglePreset: (key) =>
    set((state) => ({
      presetAvoided: state.presetAvoided.includes(key)
        ? state.presetAvoided.filter((item) => item !== key)
        : [...state.presetAvoided, key],
    })),

  addCustom: (name) =>
    set((state) => {
      const value = name.trim();
      if (!value || state.customAvoided.includes(value)) return state;
      return { customAvoided: [...state.customAvoided, value] };
    }),

  removeCustom: (name) =>
    set((state) => ({
      customAvoided: state.customAvoided.filter((item) => item !== name),
    })),

  reset: () => set({ ...INITIAL }),
}));

/*
 * dim 은 전부 파생 값이다. 클릭 핸들러에서 클래스를 직접 붙이지 않고
 * 아래 셀렉터만 쓴다. 그래야 규칙이 한곳에 모인다.
 */

/** 건너뛰기 dim — 작성 중일 때 */
export const selectSkipDim = (state: SignupState): boolean => state.onboardingMode === 'WRITING';

/** 작성하기 dim — 건너뛴 상태일 때 */
export const selectWriteDim = (state: SignupState): boolean => state.onboardingMode === 'SKIPPED';

/** 피부타입 카드 X dim — 다른 타입을 이미 골랐을 때 */
export const selectSkinTypeCardDim =
  (type: SkinTypeCode) =>
  (state: SignupState): boolean =>
    state.skinType !== null && state.skinType !== type;

/** 민감성 dim — 피부타입을 골랐고 민감성은 아직 안 눌렀을 때 */
export const selectSensitiveDim = (state: SignupState): boolean =>
  state.skinType !== null && !state.isSensitive;

/** 온보딩 영역이 펼쳐져 있는지 */
export const selectIsExpanded = (state: SignupState): boolean =>
  state.onboardingMode === 'WRITING';
