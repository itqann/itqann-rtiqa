import { useEffect, useState } from 'react';
import {
  classifyViewport,
  isTouchPrimaryDevice,
  ViewportClass,
} from '../core/deviceAndHudConfig';

export interface DeviceProfileState {
  width: number;
  height: number;
  viewportClass: ViewportClass;
  isTouch: boolean;
  isPhonePortrait: boolean;
  isPhoneLandscape: boolean;
  isCompact: boolean;
}

function readDeviceProfile(): DeviceProfileState {
  if (typeof window === 'undefined') {
    return {
      width: 1280,
      height: 800,
      viewportClass: 'desktop',
      isTouch: false,
      isPhonePortrait: false,
      isPhoneLandscape: false,
      isCompact: false,
    };
  }
  const width = window.innerWidth || document.documentElement.clientWidth || 1280;
  const height = window.innerHeight || document.documentElement.clientHeight || 800;
  const pointerCoarse =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  const viewportClass = classifyViewport(width, height);
  const isTouch = isTouchPrimaryDevice({
    viewportWidth: width,
    viewportHeight: height,
    pointerCoarse,
    maxTouchPoints,
  });
  return {
    width,
    height,
    viewportClass,
    isTouch,
    isPhonePortrait: viewportClass === 'phone-portrait',
    isPhoneLandscape: viewportClass === 'phone-landscape',
    isCompact: viewportClass === 'phone-portrait' || viewportClass === 'phone-landscape',
  };
}

export function useDeviceProfile(): DeviceProfileState {
  const [state, setState] = useState<DeviceProfileState>(() => readDeviceProfile());

  useEffect(() => {
    const update = () => {
      setState(readDeviceProfile());
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null;
    mq?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      mq?.removeEventListener?.('change', update);
    };
  }, []);

  return state;
}
