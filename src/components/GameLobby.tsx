import { useState } from 'react';
import { MAP_DEFS, MapId } from '../core/catalog';
import {
  getServerStatusDisplay,
  ServerConnectionState,
} from '../core/deviceAndHudConfig';
import { AppLang } from '../core/i18n';
import { MatchMode } from '../core/matchEngine';
import { MultiplayerRoomInfo } from '../core/onlineClient';
import { PlayerProfile } from '../core/profileStore';
import { DeviceProfileState } from '../hooks/useDeviceProfile';
import { PWAInstallButton } from './PWAInstallButton';

export type LobbyPanelKind =
  | 'none'
  | 'studio'
  | 'inventory'
  | 'settings'
  | 'academy'
  | 'rankings'
  | 'map'
  | 'home'
  | 'progression';

interface ModeDef {
  id: MatchMode;
  ar: string;
  en: string;
  descAr: string;
  descEn: string;
}

interface GameLobbyProps {
  profile: PlayerProfile;
  arabic: boolean;
  lang: AppLang;
  L: (ar: string, en: string) => string;
  device: DeviceProfileState;
  connectionState: ServerConnectionState;
  wsConnected: boolean;
  selectedMap: MapId;
  selectedMode: MatchMode;
  modes: ModeDef[];
  activeRoom: MultiplayerRoomInfo | null;
  inviteCode: string;
  matchmakingQueued: boolean;
  matchmakingQueueSize: number;
  onRetryConnection: () => void;
  onMapSelect: (mapId: MapId) => void;
  onModeSelect: (mode: MatchMode) => void;
  onOpenPanel: (panel: LobbyPanelKind) => void;
  onOpenOnboarding: () => void;
  onOpenCompetition: () => void;
  onOpenDynamicLab: () => void;
  onOpenGrandAdventures: () => void;
  onToggleAudio: () => void;
  onToggleLang: () => void;
  onRequestFullscreen: () => void;
  onStartFromHome: () => void;
  onStartMatch: (mode: MatchMode, mapId: MapId) => void;
  onQuickExploreOnline: () => void;
  onToggleMatchmaking: () => void;
}

export function GameLobby({
  profile,
  arabic,
  lang,
  L,
  device,
  connectionState,
  wsConnected,
  selectedMap,
  selectedMode,
  modes,
  activeRoom,
  inviteCode,
  matchmakingQueued,
  matchmakingQueueSize,
  onRetryConnection,
  onMapSelect,
  onModeSelect,
  onOpenPanel,
  onOpenOnboarding,
  onOpenCompetition,
  onOpenDynamicLab,
  onOpenGrandAdventures,
  onToggleAudio,
  onToggleLang,
  onRequestFullscreen,
  onStartFromHome,
  onStartMatch,
  onQuickExploreOnline,
  onToggleMatchmaking,
}: GameLobbyProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const serverDisplay = getServerStatusDisplay(connectionState, arabic);
  const isLandscape = device.isPhoneLandscape;
  const isPortrait = device.isPhonePortrait;
  const isCompact = device.isCompact;

  const stop = (e: React.PointerEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      dir={arabic ? 'rtl' : 'ltr'}
      className="safe-hud-inset pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-5 [@media(max-height:520px)]:p-2"
    >
      {/* TOP BAR — Clean Rtiqa Identity, Resources & Honest Connection Status */}
      <div
        onPointerDown={stop}
        className="pointer-events-auto relative flex items-start justify-between gap-2"
      >
        {/* Identity + Stats Card */}
        <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-teal-300/25 bg-[#08151c]/90 px-3 py-2 shadow-xl [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-300/50 bg-[#102631] text-base font-extrabold text-amber-300 shadow-inner sm:h-10 sm:w-10 [@media(max-height:520px)]:h-8 [@media(max-height:520px)]:w-8 [@media(max-height:520px)]:text-sm">
            {arabic ? 'ر' : 'R'}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-extrabold tracking-tight text-slate-50 sm:text-lg [@media(max-height:520px)]:text-xs">
                {isPortrait ? L('رتقاء', 'Rtiqa') : L('رتقاء — عالم التنافس المعرفي', 'Rtiqa World')}
              </span>
              <span className="rounded border border-teal-400/35 bg-teal-500/15 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-teal-200">
                Lv.{profile.level}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono-num">
              <span className="text-amber-300 font-bold">
                {profile.coins} {L('عملة', 'C')}
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-sky-300 font-bold">
                {profile.gems} {L('جوهرة', 'G')}
              </span>
              <span className="hidden text-slate-600 sm:inline">·</span>
              <span className="hidden text-slate-300 sm:inline">
                {profile.practiceXp} XP
              </span>
              <span className="text-slate-600">·</span>
              <span
                data-testid="lobby-connection-status"
                className={`font-sans font-bold ${
                  serverDisplay.tone === 'ok'
                    ? 'text-emerald-300'
                    : serverDisplay.tone === 'checking'
                      ? 'text-sky-200'
                      : 'text-amber-200'
                }`}
                title={serverDisplay.detail}
              >
                {serverDisplay.shortLabel}
              </span>
              {serverDisplay.canRetry && (
                <button
                  type="button"
                  onClick={onRetryConnection}
                  className="cursor-pointer rounded border border-amber-300/40 bg-amber-500/15 px-1.5 py-0.5 font-sans text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
                >
                  {L('إعادة الاتصال', 'Retry')}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Top-Right Quick Action Rail */}
        <div className="relative flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenPanel('academy')}
            className="min-h-[42px] cursor-pointer rounded-xl border border-sky-400/60 bg-[#081a24]/92 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-slate-800 [@media(max-height:520px)]:min-h-[36px] [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1"
          >
            {L('الأكاديمية', 'Academy')}
          </button>

          {!isPortrait && (
            <button
              type="button"
              onClick={() => onOpenPanel('studio')}
              className="min-h-[42px] cursor-pointer rounded-xl border border-slate-600/70 bg-[#08151c]/90 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 [@media(max-height:520px)]:min-h-[36px] [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1"
            >
              {L('المظهر', 'Studio')}
            </button>
          )}

          {!isCompact && (
            <>
              <button
                type="button"
                onClick={onToggleAudio}
                aria-label={profile.audioMuted ? 'SFX Off' : 'SFX On'}
                className="min-h-[42px] cursor-pointer rounded-xl border border-slate-600/70 bg-[#08151c]/90 px-2.5 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
              >
                {profile.audioMuted ? '🔇' : '🔊'}
              </button>
              <button
                type="button"
                onClick={onToggleLang}
                className="min-h-[42px] cursor-pointer rounded-xl border border-slate-600/70 bg-[#08151c]/90 px-2.5 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
              >
                {lang.toUpperCase()}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            className="min-h-[42px] cursor-pointer rounded-xl border border-teal-400/55 bg-[#08151c]/94 px-3 py-2 text-xs font-extrabold text-teal-200 hover:bg-slate-800 [@media(max-height:520px)]:min-h-[36px] [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1"
          >
            {menuOpen ? L('إغلاق ✕', 'Close ✕') : L('القائمة ☰', 'Menu ☰')}
          </button>

          {menuOpen && (
            <div className="rtiqa-scroll absolute top-12 end-0 z-30 grid max-h-[75dvh] w-[min(90vw,300px)] grid-cols-2 gap-1.5 overflow-y-auto rounded-xl border border-teal-400/40 bg-[#071319]/97 p-2.5 shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenPanel('studio');
                }}
                className="min-h-[42px] cursor-pointer rounded-lg border border-teal-400/45 bg-[#0c212b] px-2.5 py-2 text-start text-xs font-bold text-teal-100 hover:bg-slate-800"
              >
                {L('الشخصية والمعدات', 'Explorer Studio')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenPanel('home');
                }}
                className="min-h-[42px] cursor-pointer rounded-lg border border-teal-400/45 bg-[#0b1821] px-2.5 py-2 text-start text-xs font-bold text-teal-200 hover:bg-slate-800"
              >
                {L('منزلي وغرفتي', 'My Home')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenPanel('rankings');
                }}
                className="min-h-[42px] cursor-pointer rounded-lg border border-amber-400/45 bg-[#0b1821] px-2.5 py-2 text-start text-xs font-bold text-amber-200 hover:bg-slate-800"
              >
                {L('المركز العالمي', 'Global Hub')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenPanel('progression');
                }}
                className="min-h-[42px] cursor-pointer rounded-lg border border-violet-400/45 bg-[#0b1821] px-2.5 py-2 text-start text-xs font-bold text-violet-200 hover:bg-slate-800"
              >
                {L('المغامرات والروبوت', 'Quests & Rafeq')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenCompetition();
                }}
                className="min-h-[42px] cursor-pointer rounded-lg border border-amber-300/60 bg-[#241b07] px-2.5 py-2 text-start text-xs font-bold text-amber-100 hover:bg-[#362809]"
              >
                {L('منافسة علمية ⚡', 'Action Duel ⚡')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenDynamicLab();
                }}
                className="min-h-[42px] cursor-pointer rounded-lg border border-emerald-300/60 bg-[#08261e] px-2.5 py-2 text-start text-xs font-bold text-emerald-100 hover:bg-[#0d3b2f]"
              >
                {L('مختبر ديناميكي 🧪', 'Dynamic Lab 🧪')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenGrandAdventures();
                }}
                className="min-h-[42px] cursor-pointer rounded-lg border border-amber-300/50 bg-[#1a1608] px-2.5 py-2 text-start text-xs font-bold text-amber-200 hover:bg-[#2c240c]"
              >
                {L('الملاحم الكبرى 🧭', 'Grand Quests 🧭')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenOnboarding();
                }}
                className="min-h-[42px] cursor-pointer rounded-lg border border-teal-300/55 bg-[#062428] px-2.5 py-2 text-start text-xs font-bold text-teal-100 hover:bg-[#0a363c]"
              >
                {L('جولة البداية', 'Guided Tour')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenPanel('settings');
                }}
                className="min-h-[42px] cursor-pointer rounded-lg border border-slate-600/70 bg-[#0b1821] px-2.5 py-2 text-start text-xs font-semibold text-slate-100 hover:bg-slate-800"
              >
                {L('الإعدادات', 'Settings')}
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleAudio}
                  className="min-h-[42px] flex-1 cursor-pointer rounded-lg border border-slate-600/70 bg-[#0b1821] px-2 py-2 text-center text-xs font-semibold text-slate-100 hover:bg-slate-800"
                >
                  {profile.audioMuted ? '🔇' : '🔊'}
                </button>
                <button
                  type="button"
                  onClick={onToggleLang}
                  className="min-h-[42px] flex-1 cursor-pointer rounded-lg border border-slate-600/70 bg-[#0b1821] px-2 py-2 text-center text-xs font-bold text-slate-100 hover:bg-slate-800"
                >
                  {lang.toUpperCase()}
                </button>
              </div>
              <div className="col-span-2 flex justify-end pt-0.5">
                <PWAInstallButton label={L('تثبيت التطبيق', 'Install App')} />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* CENTER STAGE LEFT COMPLETELY UNOBSTRUCTED FOR THE 3D EXPLORER SHOWCASE */}

      {/* BOTTOM LAUNCH CONSOLE */}
      <div
        onPointerDown={stop}
        className={`pointer-events-auto mx-auto flex w-full flex-col rounded-2xl border border-teal-300/25 bg-[#07131a]/92 shadow-2xl ${
          isLandscape
            ? 'max-w-[96vw] gap-1.5 px-3 py-1.5'
            : isPortrait
              ? 'max-w-[540px] gap-2 px-3 py-2.5'
              : 'max-w-[1040px] gap-2 px-4 py-3'
        }`}
      >
        {/* Row 1: Biome/Map Switcher + Mode Chips */}
        <div
          className={`flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-700/50 pb-2 ${
            isLandscape ? 'pb-1.5' : ''
          }`}
        >
          {/* Map Chips */}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
            {MAP_DEFS.map((mp) => (
              <button
                key={mp.id}
                type="button"
                onClick={() => onMapSelect(mp.id)}
                className={`flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  selectedMap === mp.id
                    ? 'border-teal-400 bg-[#0c2d31] text-teal-100'
                    : 'border-slate-700/80 bg-[#0b1822]/90 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span>{L(mp.nameAr, mp.nameEn)}</span>
                {!isCompact && (
                  <span className="text-[10px] font-normal text-teal-300/90">
                    {L(mp.biomeTagAr, mp.biomeTagEn)}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Match Mode Horizontal Rail */}
          <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto">
            {modes.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onModeSelect(m.id)}
                title={L(m.descAr, m.descEn)}
                className={`min-h-[36px] shrink-0 cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  selectedMode === m.id
                    ? 'border-amber-300/85 bg-[#241b07] text-amber-100'
                    : 'border-slate-700/80 bg-[#0b1822]/90 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {L(m.ar, m.en)}
              </button>
            ))}
          </div>

          {/* Room Invite Code Badge (Only when connected to live server or inside an active room) */}
          {!isCompact && (wsConnected || Boolean(activeRoom)) && (
            <div className="hidden items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/85 px-2.5 py-1 lg:flex">
              <span className="font-mono-num text-[11px] font-bold text-amber-300">
                {activeRoom ? activeRoom.code : inviteCode}
              </span>
              <button
                type="button"
                onClick={() => {
                  const code = activeRoom ? activeRoom.code : inviteCode;
                  navigator.clipboard?.writeText(code).catch(() => {});
                  setCopiedInvite(true);
                  window.setTimeout(() => setCopiedInvite(false), 1800);
                }}
                className="cursor-pointer rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-semibold text-slate-100 hover:bg-teal-600"
              >
                {copiedInvite ? L('تم', 'OK') : L('نسخ', 'Copy')}
              </button>
              <button
                type="button"
                onClick={() => onOpenPanel('rankings')}
                className="cursor-pointer text-[10px] font-bold text-teal-300 hover:underline"
              >
                {L('الغرف', 'Hub')}
              </button>
            </div>
          )}
        </div>

        {/* Row 2: Honest Mode Hint + Primary Launch CTAs */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!isCompact && (
            <div className="hidden items-center gap-3 text-[11px] text-slate-400 md:flex">
              <span>{L('اسحب لتدوير الشخصية', 'Drag to rotate explorer')}</span>
              <span className="text-slate-600">·</span>
              <button
                type="button"
                onClick={onRequestFullscreen}
                className="cursor-pointer font-semibold text-sky-300 hover:underline"
              >
                {L('ملء الشاشة', 'Fullscreen')}
              </button>
            </div>
          )}

          <div
            className={`flex flex-1 flex-wrap items-center gap-2 ${
              isCompact ? 'justify-between' : 'justify-end'
            }`}
          >
            {/* Show Online Shared/Match button cleanly when connected; when offline offer quick Studio shortcut */}
            {wsConnected ? (
              selectedMode === 'explore' ? (
                <button
                  type="button"
                  onClick={onQuickExploreOnline}
                  className="min-h-[42px] cursor-pointer rounded-xl border border-emerald-400/55 bg-[#07211a] px-3 py-2 text-[11px] font-bold text-emerald-200 transition hover:bg-[#0d352a] [@media(max-height:520px)]:min-h-[38px] [@media(max-height:520px)]:py-1.5"
                >
                  {L('عالم مشترك (أونلاين)', 'Shared World')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onToggleMatchmaking}
                  className={`min-h-[42px] cursor-pointer rounded-xl border px-3 py-2 text-[11px] font-bold transition [@media(max-height:520px)]:min-h-[38px] [@media(max-height:520px)]:py-1.5 ${
                    matchmakingQueued
                      ? 'border-amber-300 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                      : 'border-amber-400/50 bg-slate-900/80 text-amber-200 hover:bg-slate-800'
                  }`}
                >
                  {matchmakingQueued
                    ? L(`جاري المطابقة (${matchmakingQueueSize}) · إلغاء`, `Searching (${matchmakingQueueSize}) · Cancel`)
                    : L('مطابقة بالخادم', 'Server Match')}
                </button>
              )
            ) : (
              isPortrait && (
                <button
                  type="button"
                  onClick={() => onOpenPanel('studio')}
                  className="min-h-[42px] cursor-pointer rounded-xl border border-slate-600/70 bg-slate-900/85 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  {L('تخصيص الشخصية', 'Customize')}
                </button>
              )
            )}

            <button
              type="button"
              data-start-journey="true"
              onClick={onStartFromHome}
              className="min-h-[42px] cursor-pointer rounded-xl border border-amber-300/75 bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-lg transition hover:bg-amber-300 [@media(max-height:520px)]:min-h-[38px] [@media(max-height:520px)]:py-1.5"
            >
              {L('رحلة من منزلك', 'Start From Home')}
            </button>

            <button
              type="button"
              data-start="true"
              onClick={() => onStartMatch(selectedMode, selectedMap)}
              className={`min-h-[44px] cursor-pointer rounded-xl bg-teal-400 px-5 py-2 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-teal-300 active:bg-teal-200 [@media(max-height:520px)]:min-h-[38px] [@media(max-height:520px)]:py-1.5 ${
                isPortrait ? 'flex-1 min-w-[160px]' : 'min-w-[155px]'
              }`}
            >
              {selectedMode === 'explore'
                ? L('انطلق للاستكشاف', 'Start Exploring')
                : L('انطلق بالمركبة', 'Board Skyship')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
