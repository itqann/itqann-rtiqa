import { useState } from 'react';
import { getCatalogItem } from '../core/catalog';
import {
  formatActionLabel,
  resolveTouchDockOrder,
  stripKeyboardHintsForTouch,
} from '../core/deviceAndHudConfig';
import {
  getInventionDeployEffect,
  getLiveCounterplayTip,
} from '../core/inWorldSimulationEngine';
import {
  getAllJourneyChapters,
  getJourneyStageStatus,
  JourneyProgressState,
  selectActiveJourneyChapter,
} from '../core/livingWorldJourneyEngine';
import { AppLang } from '../core/i18n';
import { MatchSnapshot, RESONANCE_META } from '../core/matchEngine';
import { MultiplayerRoomInfo } from '../core/onlineClient';
import { PlayerProfile } from '../core/profileStore';
import {
  DISCIPLINE_META,
  getZoneAt,
  ScientificDiscipline,
} from '../core/scientificCombatEngine';
import { DISCIPLINE_PLAYSTYLES } from '../core/combatStrategyEngine';
import { findNearestCompetitiveArena } from '../core/worldRegionsEngine';
import { getSuggestedComboPartners } from '../core/combatMechanicsRegistry';
import { KnowledgeDomainId } from '../core/knowledgeTreeEngine';
import { DeviceProfileState } from '../hooks/useDeviceProfile';
import { LobbyPanelKind } from './GameLobby';
import { soundEngine } from '../core/audio';
import { MiniMap } from './MiniMap';
import { VirtualJoystick } from './VirtualJoystick';

function speakCounterplay(text: string, isArabic: boolean): void {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = isArabic ? 'ar-SA' : 'en-US';
    u.rate = 1.05;
    u.volume = soundEngine.getTutorVoiceVolume();
    window.speechSynthesis.speak(u);
  } catch {
    // ignore unsupported TTS
  }
}

export interface NearbyPhysicsRigView {
  def: {
    id: string;
    titleAr: string;
    titleEn: string;
    promptAr: string;
    promptEn: string;
    unit: string;
    minVal: number;
    maxVal: number;
    step: number;
  };
  state: {
    value: number;
    colorHex: number;
    calibrated: boolean;
    overloaded: boolean;
    computedDisplay: string;
    readoutAr: string;
    readoutEn: string;
  };
}

export interface NearbyPropView {
  id: string;
  labelAr: string;
  labelEn: string;
}

export interface NearestLabStationView {
  discipline: ScientificDiscipline;
  labelAr: string;
  labelEn: string;
}

export interface TouchInputRefShape {
  crouch: boolean;
  sprint: boolean;
  jump: boolean;
}

interface AbilitySlotDef {
  slot: 1 | 2 | 3 | 4;
  key: string;
  ar: string;
  en: string;
  color: string;
}

interface PlayingHudProps {
  snapshot: MatchSnapshot;
  profile: PlayerProfile;
  arabic: boolean;
  lang: AppLang;
  L: (ar: string, en: string) => string;
  device: DeviceProfileState;
  activeRoom: MultiplayerRoomInfo | null;
  activeWorldEventId: string;
  calibratedRigIds: string[];
  nearbyRig: NearbyPhysicsRigView | null;
  nearbyProp: NearbyPropView | null;
  nearestLabStation: NearestLabStationView | null;
  isPlayerClimbing: boolean;
  compass: { deg: number; label: string };
  abilities: AbilitySlotDef[];
  journeyProgress: JourneyProgressState;
  discoveredInventions: string[];
  activeInventionIdx: number;
  inventionCooldown: number;
  tutorOpen: boolean;
  touchCrouchActive: boolean;
  touchSprintActive: boolean;
  onJumpFromAirship: () => void;
  onDeployParachute: () => void;
  onOpenPanel: (panel: LobbyPanelKind) => void;
  onOpenAcademyAtStation: (disc: ScientificDiscipline, dom: KnowledgeDomainId) => void;
  disciplineToDomain: (disc: ScientificDiscipline) => KnowledgeDomainId;
  onSelectJourneyChapter: (updater: (prev: JourneyProgressState) => JourneyProgressState) => void;
  onClaimJourneyReward: () => void;
  onTriggerExploreSparring: () => void;
  onReturnToLobby: () => void;
  onOpenCompetition: () => void;
  onOpenDynamicLab: () => void;
  onOpenGrandAdventures: () => void;
  onToggleAudio: () => void;
  onPlacePingAhead: () => void;
  onSendPresetChat: (presetId: string) => void;
  onJoystickChange: (x: number, y: number, sprintLock: boolean) => void;
  onCraftCombine: (itemId: string) => void;
  onAdjustRig: (rigId: string, val: number) => void;
  onFireAbility: (slot: 1 | 2 | 3 | 4) => void;
  onCycleActiveTool: () => void;
  onCycleResonance: () => void;
  onOpenFieldLab: () => void;
  onToggleTutor: () => void;
  onTriggerEurekaPulse: () => void;
  onUseShieldCell: () => void;
  onPerformDodge: () => void;
  onDeployInvention: () => void;
  onCycleInventionIdx: () => void;
  onSoundVehicleHorn: () => void;
  onToggleVehicle: () => void;
  onToggleProp: () => void;
  onToggleCarry: () => void;
  onTriggerInteract: () => void;
  onTouchFlag: (key: keyof TouchInputRefShape, val: boolean) => void;
}

export function PlayingHud({
  snapshot,
  profile,
  arabic,
  lang,
  L,
  device,
  activeRoom,
  activeWorldEventId,
  calibratedRigIds,
  nearbyRig,
  nearbyProp,
  nearestLabStation,
  isPlayerClimbing,
  compass,
  abilities,
  journeyProgress,
  discoveredInventions,
  activeInventionIdx,
  inventionCooldown,
  tutorOpen,
  touchCrouchActive,
  touchSprintActive,
  onJumpFromAirship,
  onDeployParachute,
  onOpenPanel,
  onOpenAcademyAtStation,
  disciplineToDomain,
  onSelectJourneyChapter,
  onClaimJourneyReward,
  onTriggerExploreSparring,
  onReturnToLobby,
  onOpenCompetition,
  onOpenDynamicLab,
  onOpenGrandAdventures,
  onToggleAudio,
  onPlacePingAhead,
  onSendPresetChat,
  onJoystickChange,
  onCraftCombine,
  onAdjustRig,
  onFireAbility,
  onCycleActiveTool,
  onCycleResonance,
  onOpenFieldLab,
  onToggleTutor,
  onTriggerEurekaPulse,
  onUseShieldCell,
  onPerformDodge,
  onDeployInvention,
  onCycleInventionIdx,
  onSoundVehicleHorn,
  onToggleVehicle,
  onToggleProp,
  onToggleCarry,
  onTriggerInteract,
  onTouchFlag,
}: PlayingHudProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [journeyOpen, setJourneyOpen] = useState(false);
  const [commsOpen, setCommsOpen] = useState(false);
  const [radarExpanded, setRadarExpanded] = useState(false);

  const isTouch = device.isTouch;
  const isCompact = device.isCompact;
  const isPortrait = device.isPhonePortrait;
  const isLandscape = device.isPhoneLandscape;
  const touchLayout = resolveTouchDockOrder(profile.touchHandedness);
  const bpDef = getCatalogItem(snapshot.player.backpack.itemId);
  const squadMembers = snapshot.explorers.filter((e) => e.teamId === snapshot.player.teamId && !e.isPlayer);

  const stopPtr = (e: React.PointerEvent) => {
    e.stopPropagation();
  };

  const formatTimer = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  };

  // ==================== AIRSHIP & SKYDIVING PHASE ====================
  if (snapshot.phase === 'airship' || snapshot.phase === 'skydiving') {
    return (
      <div
        dir={arabic ? 'rtl' : 'ltr'}
        className="safe-hud-inset pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-4"
      >
        <div onPointerDown={stopPtr} className="pointer-events-auto flex items-start justify-between gap-2">
          <div className="rounded-xl border border-sky-400/40 bg-[#08151d]/92 px-3.5 py-2 shadow-xl">
            <div className="text-xs font-extrabold text-sky-300 sm:text-sm">
              {snapshot.phase === 'airship'
                ? L('المركبة الجوية — رتقاء سكاي شيب', 'Rtiqa Skyship Airborne')
                : snapshot.player.parachuteOpen
                  ? L('هبوط بالمظلة العلمية', 'Parachute Glide')
                  : L('سقوط حر فوق المدينة', 'Freefall Descent')}
            </div>
            <div className="mt-0.5 flex items-center gap-2.5 text-[11px] font-mono-num text-slate-200 sm:text-xs">
              <span>
                {L('الارتفاع', 'ALT')} {Math.round(snapshot.player.y)}m
              </span>
              <span>
                {snapshot.phase === 'airship'
                  ? `${Math.round(snapshot.airship.progress * 100)}%`
                  : snapshot.player.parachuteOpen
                    ? '19 km/h'
                    : '44 km/h'}
              </span>
              <span>
                {L('المشاركون', 'Players')} {snapshot.aliveCount}
              </span>
            </div>
          </div>

          {!isCompact ? (
            <MiniMap
              snapshot={snapshot}
              arabic={arabic}
              isTouch={isTouch}
              onOpenFullMap={() => onOpenPanel('map')}
            />
          ) : (
            <button
              type="button"
              onClick={() => onOpenPanel('map')}
              className="min-h-[42px] cursor-pointer rounded-xl border border-teal-400/45 bg-[#08151d]/92 px-3 py-2 text-xs font-bold text-teal-200 shadow-lg"
            >
              🗺 {L('خريطة الهبوط', 'Drop Map')}
            </button>
          )}
        </div>

        <div
          onPointerDown={stopPtr}
          className="pointer-events-auto mx-auto flex flex-col items-center gap-2 rounded-2xl border border-sky-400/40 bg-[#08151d]/94 px-4 py-3 shadow-2xl sm:px-6 sm:py-4"
        >
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenPanel('map')}
              className="min-h-[44px] cursor-pointer rounded-xl border border-slate-500 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-100 hover:bg-slate-700"
            >
              {formatActionLabel(lang, isTouch, 'حدد موقع الهبوط', 'Mark Drop Pin', '(M)')}
            </button>
            {snapshot.phase === 'airship' ? (
              <button
                type="button"
                onClick={onJumpFromAirship}
                className="min-h-[44px] cursor-pointer rounded-xl bg-amber-400 px-6 py-2 text-sm font-extrabold text-slate-950 hover:bg-amber-300"
              >
                {formatActionLabel(lang, isTouch, 'اقفز الآن', 'Jump Now', '(Space)')}
              </button>
            ) : !snapshot.player.parachuteOpen ? (
              <button
                type="button"
                onClick={onDeployParachute}
                className="min-h-[44px] cursor-pointer rounded-xl bg-teal-400 px-6 py-2 text-sm font-extrabold text-slate-950 hover:bg-teal-300"
              >
                {formatActionLabel(lang, isTouch, 'افتح المظلة', 'Open Parachute', '(Space)')}
              </button>
            ) : (
              <span className="rounded-xl bg-teal-500/20 px-4 py-2 text-xs font-bold text-teal-200">
                {isTouch
                  ? L('وجّه بمقبض الحركة نحو منطقة الهبوط', 'Steer with the stick toward rooftops')
                  : L('وجّه بـ WASD نحو السطح أو المبنى', 'Steer with WASD toward rooftops')}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== ACTIVE PLAYING PHASE ====================
  const jStatus = getJourneyStageStatus(journeyProgress);
  const jStage = jStatus.currentStage;
  const jDistM = jStage
    ? Math.round(Math.hypot(snapshot.player.x - jStage.waypointX, snapshot.player.z - jStage.waypointZ))
    : 0;
  const currentZone = getZoneAt(snapshot.player.x, snapshot.player.z);

  const shieldPct = Math.max(0, Math.min(100, (snapshot.player.shield / Math.max(1, snapshot.player.maxShield)) * 100));
  const focusPct = Math.max(0, Math.min(100, (snapshot.player.focus / Math.max(1, snapshot.player.maxFocus)) * 100));

  const renderAbilityStrip = (horizontalOnly: boolean) => {
    const tools = snapshot.player.tools;
    const activeItem = tools[Math.min(tools.length - 1, snapshot.activeToolIndex)];
    const itemDef = activeItem ? getCatalogItem(activeItem.itemId) : null;
    const discMeta = DISCIPLINE_META[snapshot.activeDiscipline];
    const dodgeCd = snapshot.player.dodgeCooldown ?? 0;
    const dodgeReady = dodgeCd <= 0;

    return (
      <div
        className={`no-scrollbar flex w-full items-center gap-1.5 ${
          horizontalOnly
            ? 'flex-nowrap justify-start overflow-x-auto pb-0.5'
            : 'flex-wrap justify-center'
        }`}
      >
        {abilities.map((ab) => {
          const cd = snapshot.player.abilityCooldowns[ab.slot - 1];
          const ready = cd <= 0;
          return (
            <button
              key={ab.slot}
              type="button"
              disabled={!ready}
              onPointerDown={stopPtr}
              onClick={() => onFireAbility(ab.slot)}
              className={`min-h-[42px] shrink-0 touch-none cursor-pointer whitespace-nowrap rounded-lg border font-bold transition [@media(max-height:520px)]:min-h-[36px] [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1 ${
                horizontalOnly
                  ? 'max-w-[116px] truncate px-2 py-1 text-[10px]'
                  : 'px-2.5 py-1.5 text-[11px]'
              } ${
                ready ? ab.color + ' hover:brightness-125' : 'border-slate-700 bg-slate-900 text-slate-500'
              }`}
            >
              {!isTouch && !horizontalOnly && <span className="font-mono-num me-1 opacity-75">[{ab.key}]</span>}
              {L(ab.ar, ab.en)}
              {!ready && <span className="font-mono-num ms-1 text-amber-300">{cd.toFixed(1)}s</span>}
            </button>
          );
        })}

        {/* Active Tool / Discipline Switcher */}
        <button
          type="button"
          onPointerDown={stopPtr}
          onClick={onCycleActiveTool}
          className="min-h-[42px] shrink-0 touch-none cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition hover:brightness-125 [@media(max-height:520px)]:min-h-[36px] [@media(max-height:520px)]:py-1"
          style={{
            borderColor: discMeta.colorHex,
            backgroundColor: 'rgba(11, 22, 28, 0.92)',
            color: discMeta.colorHex,
          }}
        >
          {!isTouch && <span className="me-1">[Tab]</span>}
          {discMeta.shortIcon}{' '}
          {itemDef ? L(itemDef.nameAr, itemDef.nameEn) : L(discMeta.nameAr, discMeta.nameEn)}
        </button>

        {/* Resonance Switcher */}
        <button
          type="button"
          onPointerDown={stopPtr}
          onClick={onCycleResonance}
          className="min-h-[42px] shrink-0 touch-none cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition hover:brightness-125 [@media(max-height:520px)]:min-h-[36px] [@media(max-height:520px)]:py-1"
          style={{
            borderColor: RESONANCE_META[snapshot.player.resonance].color,
            backgroundColor: 'rgba(11, 22, 28, 0.92)',
            color: RESONANCE_META[snapshot.player.resonance].color,
          }}
        >
          {!isTouch && <span className="me-1">[Q]</span>}
          {L(RESONANCE_META[snapshot.player.resonance].nameAr, RESONANCE_META[snapshot.player.resonance].nameEn)}
        </button>

        {/* Field Lab Calibration */}
        <button
          type="button"
          disabled={snapshot.labCooldown > 0}
          onPointerDown={stopPtr}
          onClick={onOpenFieldLab}
          className={`min-h-[42px] shrink-0 touch-none cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition [@media(max-height:520px)]:min-h-[36px] [@media(max-height:520px)]:py-1 ${
            snapshot.overchargeTimer > 0
              ? 'border-amber-300 bg-amber-500/25 text-amber-200'
              : snapshot.labCooldown > 0
                ? 'border-slate-700 bg-slate-900 text-slate-500'
                : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/35'
          }`}
        >
          {!isTouch && <span className="me-1">[T]</span>}
          {snapshot.overchargeTimer > 0
            ? `${Math.ceil(snapshot.overchargeTimer)}s ×1.45`
            : snapshot.labCooldown > 0
              ? `${Math.ceil(snapshot.labCooldown)}s`
              : L('معايرة', 'Lab')}
        </button>

        {/* Smart Tutor Companion */}
        <button
          type="button"
          data-testid="hud-smart-tutor-btn"
          onPointerDown={stopPtr}
          onClick={onToggleTutor}
          className={`min-h-[42px] shrink-0 touch-none cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition [@media(max-height:520px)]:min-h-[36px] [@media(max-height:520px)]:py-1 ${
            tutorOpen
              ? 'border-sky-300 bg-sky-500/35 text-white'
              : 'border-sky-400/55 bg-sky-500/15 text-sky-100 hover:bg-sky-500/30'
          }`}
        >
          🎓 {!isTouch && '[B] '}
          {L('رافق', 'Tutor')}
        </button>

        {/* Eureka Pulse */}
        <button
          type="button"
          disabled={snapshot.innovationGauge < 100}
          onPointerDown={stopPtr}
          onClick={onTriggerEurekaPulse}
          className={`min-h-[42px] shrink-0 touch-none cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-extrabold transition font-mono-num [@media(max-height:520px)]:min-h-[36px] [@media(max-height:520px)]:py-1 ${
            snapshot.innovationGauge >= 100
              ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-lg hover:bg-amber-300'
              : 'border-slate-700 bg-slate-900 text-slate-300'
          }`}
        >
          {!isTouch && '[R] '}
          {snapshot.innovationGauge >= 100 ? L('إلهام!', 'EUREKA!') : `${snapshot.innovationGauge}%`}
        </button>

        {/* Shield Cell */}
        <button
          type="button"
          onPointerDown={stopPtr}
          onClick={onUseShieldCell}
          disabled={snapshot.player.shieldCells <= 0 || snapshot.player.shield >= snapshot.player.maxShield}
          className="min-h-[42px] shrink-0 touch-none cursor-pointer whitespace-nowrap rounded-lg border border-sky-400/40 bg-slate-800 px-2.5 py-1.5 text-[10px] font-bold text-sky-200 hover:bg-slate-700 disabled:opacity-40 font-mono-num [@media(max-height:520px)]:min-h-[36px] [@media(max-height:520px)]:py-1"
        >
          🛡×{snapshot.player.shieldCells}
        </button>

        {/* Quick Evade Dodge */}
        <button
          type="button"
          disabled={!dodgeReady}
          onPointerDown={stopPtr}
          onClick={onPerformDodge}
          className={`min-h-[42px] shrink-0 touch-none cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-bold font-mono-num transition [@media(max-height:520px)]:min-h-[36px] [@media(max-height:520px)]:py-1 ${
            dodgeReady
              ? 'border-emerald-400/50 bg-emerald-900/60 text-emerald-100 hover:bg-emerald-800'
              : 'border-slate-700 bg-slate-900 text-slate-400'
          }`}
        >
          {!isTouch && '[C] '}
          {dodgeReady ? L('مراوغة', 'Dodge') : `${dodgeCd.toFixed(1)}s`}
        </button>

        {/* Discovered Invention */}
        {discoveredInventions.length > 0 && (() => {
          const invId = discoveredInventions[activeInventionIdx % discoveredInventions.length];
          const fx = getInventionDeployEffect(invId);
          if (!fx) return null;
          const ready = inventionCooldown <= 0;
          return (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                disabled={!ready}
                onPointerDown={stopPtr}
                onClick={onDeployInvention}
                className={`min-h-[42px] touch-none cursor-pointer whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-extrabold transition [@media(max-height:520px)]:min-h-[36px] [@media(max-height:520px)]:py-1 ${
                  ready
                    ? 'border-amber-300/75 bg-amber-500/25 text-amber-100 hover:bg-amber-500/40'
                    : 'border-slate-700 bg-slate-900 text-slate-500'
                }`}
              >
                {!isTouch && '[X] '}
                {fx.icon} {ready ? L(fx.nameAr, fx.nameEn) : `${inventionCooldown.toFixed(1)}s`}
              </button>
              {discoveredInventions.length > 1 && (
                <button
                  type="button"
                  onPointerDown={stopPtr}
                  onClick={onCycleInventionIdx}
                  className="min-h-[42px] touch-none cursor-pointer rounded-lg border border-slate-600 bg-slate-800 px-2 py-1.5 text-[10px] font-bold text-slate-200 hover:bg-slate-700 [@media(max-height:520px)]:min-h-[36px]"
                >
                  ⇄
                </button>
              )}
            </div>
          );
        })()}

        {/* Bag / Inventory */}
        <button
          type="button"
          onPointerDown={stopPtr}
          onClick={() => onOpenPanel('inventory')}
          className="min-h-[42px] shrink-0 touch-none cursor-pointer whitespace-nowrap rounded-lg bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 hover:bg-slate-700 [@media(max-height:520px)]:min-h-[36px] [@media(max-height:520px)]:py-1"
        >
          {L(`الحقيبة (${snapshot.player.tools.length})`, `Bag (${snapshot.player.tools.length})`)}
        </button>

        {/* Vehicles */}
        {(snapshot.nearbyVehicleId || snapshot.player.inVehicleId) && (
          <div className="flex shrink-0 items-center gap-1">
            {snapshot.player.inVehicleId && (
              <button
                type="button"
                onPointerDown={stopPtr}
                onClick={onSoundVehicleHorn}
                className="min-h-[42px] touch-none cursor-pointer whitespace-nowrap rounded-lg border border-amber-300/60 bg-amber-600/90 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-500"
              >
                🔊 {formatActionLabel(lang, isTouch, 'بوق', 'Horn', '(H)')}
              </button>
            )}
            <button
              type="button"
              onPointerDown={stopPtr}
              onClick={onToggleVehicle}
              className="min-h-[42px] touch-none cursor-pointer whitespace-nowrap rounded-lg bg-sky-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-sky-500"
            >
              {snapshot.player.inVehicleId
                ? formatActionLabel(lang, isTouch, 'ترجل', 'Exit', '(V)')
                : snapshot.nearbyVehicleId === 'sky-train'
                  ? formatActionLabel(lang, isTouch, 'ركوب القطار', 'Board Train', '(V)')
                  : snapshot.nearbyVehicleId?.startsWith('bus-')
                    ? formatActionLabel(lang, isTouch, 'ركوب الحافلة', 'Board Bus', '(V)')
                    : formatActionLabel(lang, isTouch, 'قيادة', 'Drive', '(V)')}
            </button>
          </div>
        )}

        {/* World Props */}
        {nearbyProp && (
          <button
            type="button"
            onPointerDown={stopPtr}
            onClick={onToggleProp}
            className="min-h-[42px] shrink-0 touch-none cursor-pointer whitespace-nowrap rounded-lg border border-amber-300/60 bg-amber-900/75 px-2.5 py-1.5 text-[11px] font-bold text-amber-100 hover:bg-amber-800"
          >
            {!isTouch && '[O] '}
            {L(nearbyProp.labelAr, nearbyProp.labelEn)}
          </button>
        )}
      </div>
    );
  };

  const renderJoystickCluster = () => (
    <div
      onPointerDown={stopPtr}
      className="flex shrink-0 flex-col items-start gap-1.5"
    >
      {snapshot.canCraftItemId && (
        <button
          type="button"
          onClick={() => onCraftCombine(snapshot.canCraftItemId!)}
          className="pointer-events-auto min-h-[38px] touch-none cursor-pointer rounded-xl border border-amber-300 bg-amber-500/95 px-2.5 py-1.5 text-[10px] font-extrabold text-slate-950 shadow hover:bg-amber-400"
        >
          {L('دمج فوري ⚡', 'Quick Craft ⚡')}
        </button>
      )}
      <div className={isTouch ? 'flex' : 'hidden max-lg:flex'}>
        <VirtualJoystick
          scale={
            isLandscape
              ? Math.min(0.84, profile.touchScale)
              : isPortrait
                ? Math.min(0.9, profile.touchScale)
                : profile.touchScale
          }
          opacity={profile.touchOpacity}
          alignSide={touchLayout.joystickSide}
          onChange={onJoystickChange}
        />
      </div>
    </div>
  );

  const renderRightActionCluster = () => (
    <div
      onPointerDown={stopPtr}
      className={`pointer-events-auto flex shrink-0 flex-col gap-1.5 ${
        touchLayout.actionsSide === 'left' ? 'items-start' : 'items-end'
      }`}
    >
      {/* Contextual Actions Stacked Cleanly Above Movement Cluster */}
      {(snapshot.player.carryingTeammateId || snapshot.nearbyInteract?.kind === 'rescue') && (
        <button
          type="button"
          onClick={onToggleCarry}
          className="min-h-[40px] touch-none cursor-pointer rounded-xl border border-indigo-300/65 bg-indigo-600/95 px-3 py-1.5 text-center text-[11px] font-bold text-white shadow hover:bg-indigo-500"
        >
          {snapshot.player.carryingTeammateId
            ? formatActionLabel(lang, isTouch, 'إنزال الزميل', 'Drop Teammate', '(G)')
            : formatActionLabel(lang, isTouch, 'حمل الزميل', 'Carry Teammate', '(G)')}
        </button>
      )}

      {nearestLabStation && (
        <button
          type="button"
          onClick={() =>
            onOpenAcademyAtStation(nearestLabStation.discipline, disciplineToDomain(nearestLabStation.discipline))
          }
          className="min-h-[40px] touch-none cursor-pointer rounded-xl border border-sky-300/70 bg-sky-600/95 px-3 py-1.5 text-center text-[11px] font-extrabold text-white shadow hover:bg-sky-500"
        >
          {formatActionLabel(
            lang,
            isTouch,
            `تجربة: ${nearestLabStation.labelAr}`,
            `Lab: ${nearestLabStation.labelEn}`,
            '(E)',
          )}
        </button>
      )}

      {snapshot.nearbyInteract && (
        <button
          type="button"
          onClick={onTriggerInteract}
          className={`min-h-[44px] touch-none cursor-pointer rounded-xl border px-3.5 py-2 text-center text-xs leading-tight font-extrabold shadow-lg ${
            snapshot.nearbyInteract.kind === 'recall'
              ? 'border-emerald-300 bg-emerald-500 text-slate-950 hover:bg-emerald-400'
              : snapshot.nearbyInteract.kind === 'duel'
                ? 'border-amber-300 bg-amber-500 text-slate-950 hover:bg-amber-400'
                : snapshot.nearbyInteract.kind === 'rescue'
                  ? 'border-sky-300 bg-sky-500 text-slate-950 hover:bg-sky-400'
                  : 'border-teal-300 bg-teal-500 text-slate-950 hover:bg-teal-400'
          }`}
        >
          {stripKeyboardHintsForTouch(
            L(snapshot.nearbyInteract.labelAr, snapshot.nearbyInteract.labelEn),
            isTouch || isCompact,
          )}
        </button>
      )}

      {/* Ergonomic Physical Thumb Buttons (Jump, Run, Crouch) */}
      <div
        data-testid="touch-action-cluster"
        className={`${isTouch ? 'flex' : 'hidden max-lg:flex'} items-end gap-1.5 touch-none`}
        style={{
          transform: `translate(${profile.touchActionOffsetX}px, ${-profile.touchActionOffsetY}px) scale(${Math.min(1, profile.touchScale)})`,
          opacity: profile.touchOpacity,
        }}
      >
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onTouchFlag('crouch', !touchCrouchActive);
          }}
          className={`min-h-[44px] min-w-[50px] touch-none rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
            snapshot.player.crouching || touchCrouchActive
              ? 'border-teal-300 bg-teal-500/85 text-slate-950'
              : 'border-slate-500/75 bg-[#08151d]/90 text-slate-100'
          }`}
        >
          {L('انحناء', 'Crouch')}
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onTouchFlag('sprint', !touchSprintActive);
          }}
          className={`min-h-[44px] min-w-[50px] touch-none rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
            touchSprintActive
              ? 'border-amber-300 bg-amber-400 text-slate-950'
              : 'border-amber-400/55 bg-[#08151d]/90 text-amber-100'
          }`}
        >
          {L('جري', 'Run')}
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onTouchFlag('jump', true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            onTouchFlag('jump', false);
          }}
          onPointerCancel={() => onTouchFlag('jump', false)}
          className="min-h-[50px] min-w-[58px] touch-none rounded-2xl border-2 border-teal-300/75 bg-[#0d2d37]/92 px-3 py-2 text-xs font-extrabold text-teal-100 shadow-lg active:bg-teal-400 active:text-slate-950"
        >
          {L('قفز', 'Jump')}
        </button>
      </div>
    </div>
  );

  return (
    <div dir={arabic ? 'rtl' : 'ltr'} className="pointer-events-none absolute inset-0 z-10">
      {/* ==================== TOP STATUS & COMPACT HUD HEADER ==================== */}
      <div className="safe-hud-inset pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-1.5 p-2 sm:p-3">
        <div className="flex w-full items-start justify-between gap-2">
        {/* Top-Left: Map/Coins/Vitality & Living Journey Strip */}
        <div onPointerDown={stopPtr} className={`pointer-events-auto flex min-w-0 flex-col gap-1.5 ${isPortrait ? 'max-w-[46vw]' : 'max-w-[64vw] sm:max-w-[52vw]'}`}>
          {/* Compact Status Pill + Embedded Phone Vitality Bars */}
          <div className="flex flex-col gap-1 rounded-xl border border-teal-300/25 bg-[#07131a]/92 px-2.5 py-1.5 shadow-lg sm:px-3">
            <div className="flex items-center gap-1.5 whitespace-nowrap text-[11px] sm:gap-2 sm:text-xs">
              <span className="font-extrabold text-teal-300">
                {snapshot.mapId === 'island' ? L('الأرخبيل', 'Archipelago') : L('رتقاء', 'Rtiqa')}
              </span>
              <span className="text-slate-600">·</span>
              <span className="font-mono-num text-slate-100">{snapshot.aliveCount}</span>
              {snapshot.mode !== 'explore' && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className={`font-mono-num ${snapshot.zone.shrinking ? 'font-bold text-amber-300' : 'text-slate-300'}`}>
                    {formatTimer(snapshot.zone.phaseTimer)}
                  </span>
                </>
              )}
              <span className="text-slate-600">·</span>
              <span className="font-mono-num font-bold text-amber-300">{snapshot.coinsInMatch}</span>
              {snapshot.xpMultiplier > 1 && (
                <span className="font-mono-num font-bold text-emerald-300">×{snapshot.xpMultiplier}</span>
              )}
              {!isCompact && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="max-w-[130px] truncate font-bold" style={{ color: currentZone.colorHex }}>
                    {L(snapshot.regionNameAr, snapshot.regionNameEn)}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span title={snapshot.isSafeZone ? L('منطقة آمنة', 'Safe Zone') : L('منافسة مفتوحة', 'Frontier')}>
                    {snapshot.isSafeZone ? '🛡' : '⚔'}
                  </span>
                </>
              )}
            </div>

            {/* Compact Shield & Focus Bars right inside Top-Left Pill on Phones */}
            {isCompact && (
              <div className="grid grid-cols-2 gap-1.5 text-[9px] font-mono-num">
                <div className="flex items-center gap-1">
                  <span className="text-sky-300 font-bold">{Math.round(snapshot.player.shield)}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full bg-sky-400" style={{ width: `${shieldPct}%` }} />
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-teal-300 font-bold">{Math.round(snapshot.player.focus)}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full ${snapshot.player.focus < 30 ? 'bg-amber-400' : 'bg-teal-400'}`}
                      style={{ width: `${focusPct}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Journey Objective Strip (Desktop / Tablet / Landscape sits inline under Status Pill) */}
          {!isPortrait && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-[#07131a]/92 px-2.5 py-1 text-[10px] shadow-md sm:text-[11px]">
                <span className="font-mono-num font-extrabold text-amber-300 shrink-0">
                  {jStatus.readyToClaim ? L('★ مكتمل', '★ DONE') : `${jStatus.currentIndex}/${jStatus.totalStages}`}
                </span>
                <span className="min-w-0 flex-1 truncate font-bold text-slate-100">
                  {jStatus.readyToClaim
                    ? L(jStatus.chapter.titleAr, jStatus.chapter.titleEn)
                    : jStage
                      ? L(jStage.titleAr, jStage.titleEn)
                      : L('الرحلة مكتملة', 'Journey Complete')}
                </span>
                {jStage && (
                  <span className="font-mono-num shrink-0 text-[10px] text-teal-300">📍 {jDistM}m</span>
                )}
                {jStatus.readyToClaim ? (
                  <button
                    type="button"
                    data-claim-journey="true"
                    onClick={onClaimJourneyReward}
                    className="shrink-0 cursor-pointer rounded-lg bg-amber-400 px-2 py-1 text-[10px] font-extrabold text-slate-950 hover:bg-amber-300"
                  >
                    {L(`استلام +${jStatus.chapter.rewardXp} XP`, `Claim +${jStatus.chapter.rewardXp}`)}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setJourneyOpen((v) => !v)}
                    className="shrink-0 cursor-pointer rounded border border-slate-600 bg-slate-800/85 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200 hover:bg-slate-700"
                  >
                    {journeyOpen ? L('إخفاء', 'Hide') : L('الرحلة ▾', 'Guide ▾')}
                  </button>
                )}
              </div>

              {journeyOpen && jStage && (
                <div className="max-w-[330px] rounded-xl border border-teal-400/35 bg-[#07131a]/96 p-2.5 text-[11px] shadow-2xl">
                  <div className="font-bold text-amber-200">{L(jStatus.chapter.titleAr, jStatus.chapter.titleEn)}</div>
                  <p className="mt-1 text-[10px] leading-relaxed text-slate-300">{L(jStage.hintAr, jStage.hintEn)}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {getAllJourneyChapters().map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => onSelectJourneyChapter((prev) => selectActiveJourneyChapter(prev, ch.id))}
                        className={`cursor-pointer rounded border px-1.5 py-0.5 text-[9px] font-bold ${
                          ch.id === journeyProgress.activeChapterId
                            ? 'border-teal-400 bg-teal-500/20 text-teal-200'
                            : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {L(ch.titleAr, ch.titleEn)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Squad Strip on Desktop/Tablet */}
          {!isCompact && squadMembers.length > 0 && (
            <div className="flex flex-col gap-1">
              {squadMembers.map((m) => (
                <div
                  key={m.id}
                  className="flex w-[190px] items-center justify-between gap-2 rounded border border-slate-700/70 bg-[#0b161c]/88 px-2.5 py-1 text-[10px]"
                >
                  <span className="truncate font-semibold text-slate-100">{L(m.nameAr, m.nameEn)}</span>
                  <span
                    className={`font-mono-num font-bold ${
                      m.status === 'eliminated' ? 'text-rose-400' : m.status === 'downed' ? 'text-amber-300' : 'text-sky-300'
                    }`}
                  >
                    {m.status === 'eliminated'
                      ? L('مُستبعَد', 'OUT')
                      : m.status === 'downed'
                        ? L('يحتاج إنقاذ', 'DOWN')
                        : `${Math.round(m.focus)}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top-Right: Menu, MiniMap / Compact Map Pill */}
        <div onPointerDown={stopPtr} className="pointer-events-auto relative flex flex-col items-end gap-1.5">
          {isCompact ? (
            <div className="flex items-center gap-1.5">
              {snapshot.mode === 'explore' && (
                <button
                  type="button"
                  onClick={onTriggerExploreSparring}
                  className={`min-h-[40px] cursor-pointer whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                    snapshot.sparringActive
                      ? 'border-amber-300 bg-amber-400 text-slate-950'
                      : 'border-amber-400/60 bg-[#08151d]/92 text-amber-200'
                  }`}
                >
                  {snapshot.sparringActive ? L('قتال نشط', 'Sparring') : L('قتال', 'Spar')}
                </button>
              )}
              <button
                type="button"
                onClick={() => setRadarExpanded((v) => !v)}
                className="min-h-[40px] cursor-pointer whitespace-nowrap rounded-xl border border-teal-400/45 bg-[#08151d]/92 px-2.5 py-1.5 text-[11px] font-bold text-teal-200"
                title={L('إظهار أو إخفاء الرادار المصغر', 'Toggle Mini-Radar')}
              >
                🗺
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                className="min-h-[40px] cursor-pointer whitespace-nowrap rounded-xl border border-teal-400/55 bg-[#08151d]/94 px-2.5 py-1.5 text-[11px] font-bold text-teal-100"
              >
                {menuOpen ? L('✕', '✕') : L('☰', '☰')}
              </button>
              <button
                type="button"
                onClick={onReturnToLobby}
                className="min-h-[40px] cursor-pointer whitespace-nowrap rounded-xl border border-rose-500/45 bg-[#1b0b0f]/92 px-2.5 py-1.5 text-[11px] font-bold text-rose-200"
              >
                {L('خروج', 'Exit')}
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-end gap-1.5">
                {activeRoom && (
                  <div className="rounded border border-emerald-400/50 bg-emerald-950/70 px-2 py-1 text-[10px] font-bold text-emerald-200 font-mono-num">
                    {activeRoom.code} · {activeRoom.playerCount}/{activeRoom.maxPlayers}
                  </div>
                )}
                <button
                  type="button"
                  onClick={onOpenCompetition}
                  className="cursor-pointer rounded-lg border border-amber-300/80 bg-[#241b07]/95 px-2.5 py-1.5 text-xs font-bold text-amber-100 hover:bg-[#362809]"
                >
                  {L('منافسة ⚡', 'Duel ⚡')}
                </button>
                <button
                  type="button"
                  onClick={onOpenDynamicLab}
                  className="cursor-pointer rounded-lg border border-emerald-300/80 bg-[#08261e]/95 px-2.5 py-1.5 text-xs font-bold text-emerald-100 hover:bg-[#0d3b2f]"
                >
                  {L('مختبر 🧪', 'Lab 🧪')}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPanel('home')}
                  className="cursor-pointer rounded-lg border border-teal-400/50 bg-[#071218]/92 px-2.5 py-1.5 text-xs font-bold text-teal-200 hover:bg-slate-800"
                >
                  {L('منزلي', 'Home')}
                </button>
                <button
                  type="button"
                  onClick={onPlacePingAhead}
                  className="cursor-pointer rounded-lg border border-amber-400/40 bg-[#071218]/92 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-slate-800"
                >
                  {L('إشارة', 'Ping')}
                </button>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-expanded={menuOpen}
                  className="cursor-pointer rounded-lg border border-teal-400/50 bg-[#071218]/94 px-2.5 py-1.5 text-xs font-bold text-teal-100 hover:bg-slate-800"
                >
                  {menuOpen ? L('إغلاق ✕', 'Close ✕') : L('القائمة ☰', 'Menu ☰')}
                </button>
              </div>
              <MiniMap
                snapshot={snapshot}
                arabic={arabic}
                isTouch={isTouch}
                onOpenFullMap={() => onOpenPanel('map')}
              />
            </>
          )}

          {/* Optional Expanded Mini-Radar on Phone (floats cleanly without shifting layout) */}
          {isCompact && radarExpanded && (
            <div className="absolute top-11 end-0 z-20">
              <MiniMap
                snapshot={snapshot}
                arabic={arabic}
                isTouch={isTouch}
                onOpenFullMap={() => {
                  setRadarExpanded(false);
                  onOpenPanel('map');
                }}
              />
            </div>
          )}

          {/* Unified Action Popover Menu */}
          {menuOpen && (
            <div className="rtiqa-scroll absolute top-11 end-0 z-30 grid max-h-[70dvh] w-[min(86vw,270px)] grid-cols-2 gap-1.5 overflow-y-auto rounded-xl border border-teal-400/40 bg-[#071319]/97 p-2.5 shadow-2xl">
              {activeRoom && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setCommsOpen((o) => !o);
                  }}
                  className="min-h-[40px] cursor-pointer rounded-lg border border-sky-400/50 bg-[#0b161c] px-2 py-2 text-[11px] font-bold text-sky-200"
                >
                  {L('تواصل آمن', 'Comms')}
                </button>
              )}
              {snapshot.mode === 'explore' && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onTriggerExploreSparring();
                  }}
                  className="min-h-[40px] cursor-pointer rounded-lg border border-amber-400/60 bg-[#0b161c] px-2 py-2 text-[11px] font-bold text-amber-200"
                >
                  {snapshot.sparringActive ? L('قتال نشط', 'Sparring') : L('تدريب قتال', 'Smart Spar')}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenPanel('map');
                }}
                className="min-h-[40px] cursor-pointer rounded-lg border border-teal-400/45 bg-[#0b161c] px-2 py-2 text-[11px] font-bold text-teal-200"
              >
                🗺 {L('الخريطة الكاملة', 'Full Map')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenCompetition();
                }}
                className="min-h-[40px] cursor-pointer rounded-lg border border-amber-300/70 bg-[#241b07] px-2 py-2 text-[11px] font-bold text-amber-100"
              >
                {L('منافسة علمية ⚡', 'Action Duel ⚡')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenDynamicLab();
                }}
                className="min-h-[40px] cursor-pointer rounded-lg border border-emerald-300/70 bg-[#08261e] px-2 py-2 text-[11px] font-bold text-emerald-100"
              >
                {L('مختبر 🧪', 'Lab 🧪')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenPanel('academy');
                }}
                className="min-h-[40px] cursor-pointer rounded-lg border border-sky-400/60 bg-[#0b161c] px-2 py-2 text-[11px] font-bold text-sky-200"
              >
                {L('الأكاديمية', 'Academy')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenPanel('progression');
                }}
                className="min-h-[40px] cursor-pointer rounded-lg border border-violet-400/50 bg-[#0b161c] px-2 py-2 text-[11px] font-bold text-violet-200"
              >
                {L('المغامرات', 'Quests')}
              </button>
              <button
                type="button"
                data-open-grand-adventures="true"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenGrandAdventures();
                }}
                className="min-h-[40px] cursor-pointer rounded-lg border border-amber-300/60 bg-[#1a1608] px-2 py-2 text-[11px] font-bold text-amber-200"
              >
                {L('الملاحم الكبرى 🧭', 'Grand Quests 🧭')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenPanel('home');
                }}
                className="min-h-[40px] cursor-pointer rounded-lg border border-teal-400/50 bg-[#0b161c] px-2 py-2 text-[11px] font-bold text-teal-200"
              >
                {L('منزلي', 'Home')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onPlacePingAhead();
                  setMenuOpen(false);
                }}
                className="min-h-[40px] cursor-pointer rounded-lg border border-amber-400/40 bg-[#0b161c] px-2 py-2 text-[11px] font-semibold text-amber-200"
              >
                {formatActionLabel(lang, isTouch, 'إشارة ميدانية', 'Field Ping', '(F)')}
              </button>
              <button
                type="button"
                onClick={onToggleAudio}
                className="min-h-[40px] cursor-pointer rounded-lg border border-slate-600/60 bg-[#0b161c] px-2 py-2 text-[11px] font-semibold text-slate-100"
              >
                {profile.audioMuted ? L('الصوت: مكتوم 🔇', 'Audio: Off 🔇') : L('الصوت: مفعّل 🔊', 'Audio: On 🔊')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenPanel('settings');
                }}
                className="min-h-[40px] cursor-pointer rounded-lg border border-slate-600/60 bg-[#0b161c] px-2 py-2 text-[11px] font-semibold text-slate-100"
              >
                {L('إعدادات', 'Settings')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onReturnToLobby();
                }}
                className="col-span-2 min-h-[40px] cursor-pointer rounded-lg border border-rose-500/45 bg-[#1a0b0e] px-2 py-2 text-[11px] font-bold text-rose-200"
              >
                {L('خروج للصالة الرئيسية', 'Return to Lobby')}
              </button>
            </div>
          )}
        </div>
        </div>

        {/* Full-width Portrait Journey Strip on Row 2 so stage title never clips mid-word */}
        {isPortrait && (
          <div onPointerDown={stopPtr} className="pointer-events-auto flex w-full flex-col gap-1">
            <div className="flex w-full items-center gap-1.5 rounded-xl border border-amber-400/35 bg-[#07131a]/92 px-2.5 py-1 text-[10px] shadow-md">
              <span className="font-mono-num shrink-0 font-extrabold text-amber-300">
                {jStatus.readyToClaim ? L('★ مكتمل', '★ DONE') : `${jStatus.currentIndex}/${jStatus.totalStages}`}
              </span>
              <span className="min-w-0 flex-1 truncate font-bold text-slate-100">
                {jStatus.readyToClaim
                  ? L(jStatus.chapter.titleAr, jStatus.chapter.titleEn)
                  : jStage
                    ? L(jStage.titleAr, jStage.titleEn)
                    : L('الرحلة مكتملة', 'Journey Complete')}
              </span>
              {jStage && (
                <span className="font-mono-num shrink-0 text-[10px] text-teal-300">📍 {jDistM}m</span>
              )}
              {jStatus.readyToClaim ? (
                <button
                  type="button"
                  data-claim-journey="true"
                  onClick={onClaimJourneyReward}
                  className="shrink-0 cursor-pointer rounded-lg bg-amber-400 px-2 py-1 text-[10px] font-extrabold text-slate-950 hover:bg-amber-300"
                >
                  {L(`استلام +${jStatus.chapter.rewardXp} XP`, `Claim +${jStatus.chapter.rewardXp}`)}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setJourneyOpen((v) => !v)}
                  className="shrink-0 cursor-pointer rounded border border-slate-600 bg-slate-800/85 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200 hover:bg-slate-700"
                >
                  {journeyOpen ? L('إخفاء', 'Hide') : L('الرحلة ▾', 'Guide ▾')}
                </button>
              )}
            </div>

            {journeyOpen && jStage && (
              <div className="w-full max-w-[360px] rounded-xl border border-teal-400/35 bg-[#07131a]/96 p-2.5 text-[11px] shadow-2xl">
                <div className="font-bold text-amber-200">{L(jStatus.chapter.titleAr, jStatus.chapter.titleEn)}</div>
                <p className="mt-1 text-[10px] leading-relaxed text-slate-300">{L(jStage.hintAr, jStage.hintEn)}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {getAllJourneyChapters().map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onSelectJourneyChapter((prev) => selectActiveJourneyChapter(prev, ch.id))}
                      className={`cursor-pointer rounded border px-1.5 py-0.5 text-[9px] font-bold ${
                        ch.id === journeyProgress.activeChapterId
                          ? 'border-teal-400 bg-teal-500/20 text-teal-200'
                          : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {L(ch.titleAr, ch.titleEn)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Desktop Top Compass */}
      {!isCompact && (
        <div className="pointer-events-none absolute top-[72px] left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-1 xl:flex">
          <div className="flex items-center gap-3 rounded-lg border border-teal-300/25 bg-[#071218]/92 px-4 py-1 text-[11px] font-mono-num shadow">
            <span className="font-extrabold text-teal-300">{compass.label}</span>
            <span className="font-bold text-slate-100">{String(compass.deg).padStart(3, '0')}°</span>
            <span className="text-slate-500">·</span>
            <span className="text-[10px] font-bold" style={{ color: RESONANCE_META[snapshot.player.resonance].color }}>
              {L(RESONANCE_META[snapshot.player.resonance].nameAr, RESONANCE_META[snapshot.player.resonance].nameEn)}
            </span>
          </div>
          {snapshot.nearestRival && (
            <div className="flex items-center gap-2 rounded-md border border-amber-400/35 bg-[#071218]/92 px-3 py-1 text-[10px] shadow">
              <span className="font-bold text-slate-100">
                {L(snapshot.nearestRival.nameAr, snapshot.nearestRival.nameEn)}
              </span>
              <span className="font-mono-num text-slate-400">{snapshot.nearestRival.distance}m</span>
              <span
                className="rounded px-1.5 py-0.5 text-[9px] font-bold text-slate-950"
                style={{ backgroundColor: RESONANCE_META[snapshot.nearestRival.resonance].color }}
              >
                {L(
                  RESONANCE_META[snapshot.nearestRival.resonance].nameAr,
                  RESONANCE_META[snapshot.nearestRival.resonance].nameEn,
                )}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Callouts */}
      {snapshot.activeComboBanner && (
        <div className="pointer-events-none absolute top-[18%] left-1/2 z-20 -translate-x-1/2">
          <div className="rounded-lg border border-amber-300 bg-[#1a1608]/95 px-4 py-1.5 text-sm font-extrabold text-amber-200 shadow-2xl">
            {stripKeyboardHintsForTouch(L(snapshot.activeComboBanner.textAr, snapshot.activeComboBanner.textEn), isTouch)}
          </div>
        </div>
      )}
      {snapshot.combatCallout && (
        <div className="pointer-events-none absolute top-[24%] left-1/2 z-20 max-w-[90vw] -translate-x-1/2">
          <div
            className="rounded-lg border px-4 py-1.5 text-center text-xs font-extrabold tracking-wide shadow-2xl sm:text-sm"
            style={{
              borderColor: snapshot.combatCallout.color,
              backgroundColor: 'rgba(11, 22, 28, 0.92)',
              color: snapshot.combatCallout.color,
            }}
          >
            {stripKeyboardHintsForTouch(L(snapshot.combatCallout.textAr, snapshot.combatCallout.textEn), isTouch)}
          </div>
        </div>
      )}

      {/* Event Ticker on Desktop */}
      {!isCompact && (
        <div className="pointer-events-none absolute top-[134px] left-1/2 z-10 hidden w-full max-w-[440px] -translate-x-1/2 flex-col items-center gap-1 px-3 sm:flex">
          {snapshot.events.slice(0, 2).map((ev) => (
            <div
              key={ev.id}
              className="rounded border border-slate-600/50 bg-[#071218]/92 px-3 py-1 text-center text-[11px] font-medium text-slate-100 shadow"
            >
              {stripKeyboardHintsForTouch(L(ev.textAr, ev.textEn), isTouch)}
            </div>
          ))}
        </div>
      )}

      {/* Floating Nearby 3D Physics Rig Card — safely positioned so it NEVER collides with joystick or thumb buttons */}
      {nearbyRig && (
        <div
          onPointerDown={stopPtr}
          className={`pointer-events-auto fixed left-1/2 z-20 flex -translate-x-1/2 flex-col gap-1 rounded-xl border border-emerald-400/55 bg-[#040e15]/96 px-3 py-2 text-[11px] shadow-2xl ${
            isPortrait
              ? 'bottom-[176px] w-[min(92vw,420px)]'
              : isLandscape
                ? 'bottom-[90px] w-[min(60vw,360px)]'
                : 'bottom-[128px] w-[min(92vw,420px)]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: `#${nearbyRig.state.colorHex.toString(16).padStart(6, '0')}` }}
              />
              <span className="font-extrabold text-emerald-200">{L(nearbyRig.def.titleAr, nearbyRig.def.titleEn)}</span>
              {calibratedRigIds.includes(nearbyRig.def.id) && (
                <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[9px] font-bold text-emerald-200">
                  {L('معاير ✓', 'Locked ✓')}
                </span>
              )}
            </div>
            <span className="font-mono-num font-bold text-sky-200">
              {nearbyRig.state.value}
              {nearbyRig.def.unit} → {nearbyRig.state.computedDisplay}
            </span>
          </div>
          <input
            type="range"
            aria-label={L(nearbyRig.def.titleAr, nearbyRig.def.titleEn)}
            min={nearbyRig.def.minVal}
            max={nearbyRig.def.maxVal}
            step={nearbyRig.def.step}
            value={nearbyRig.state.value}
            onChange={(e) => onAdjustRig(nearbyRig.def.id, Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-emerald-400"
          />
        </div>
      )}

      {/* ==================== BOTTOM HUD DOCK — PHYSICAL LTR ENFORCED ==================== */}
      <div className="safe-hud-inset pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col gap-1.5 p-2 sm:p-3">
        {/* On Portrait Phones: Clean Horizontal Ability Strip sits directly above the Joystick + Thumb Cluster */}
        {isPortrait && (
          <div
            onPointerDown={stopPtr}
            className="pointer-events-auto mx-auto w-full max-w-[540px] rounded-xl border border-teal-300/25 bg-[#07131a]/92 px-2 py-1 shadow-xl"
          >
            {renderAbilityStrip(true)}
          </div>
        )}

        {/* Physical LTR Thumb Dock: Left Side vs Right Side never inverted by Arabic dir="rtl" */}
        <div
          dir={touchLayout.dockDir}
          data-testid="playing-touch-dock"
          className="pointer-events-none flex w-full items-end justify-between gap-2"
        >
          {touchLayout.joystickSide === 'left' ? renderJoystickCluster() : renderRightActionCluster()}

          {/* Center Dock for Desktop, Tablet, and Phone Landscape */}
          {!isPortrait && (
            <div
              dir={arabic ? 'rtl' : 'ltr'}
              onPointerDown={stopPtr}
              className={`pointer-events-auto mx-auto flex min-w-0 flex-col items-center gap-1 rounded-xl border border-teal-300/25 bg-[#07131a]/94 px-2.5 py-1.5 shadow-xl ${
                isLandscape
                  ? 'max-w-[calc(100vw-280px)] flex-1 py-1'
                  : 'max-w-[82vw] flex-initial px-3 py-2'
              }`}
            >
              {/* Shield & Focus Bars on Desktop/Tablet (Landscape & Portrait phone show them in top pill to keep center slim) */}
              {!isCompact && (
                <div className="w-full min-w-[260px] space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num">
                    <span className="whitespace-nowrap font-semibold text-sky-300">
                      {L('درع', 'SHD')} {Math.round(snapshot.player.shield)}/{snapshot.player.maxShield}
                    </span>
                    <span className="truncate font-semibold text-slate-300">
                      {bpDef ? L(bpDef.nameAr, bpDef.nameEn) : ''}
                      {snapshot.player.swimming ? ` · ${L('سباحة', 'Swim')}` : ''}
                      {snapshot.player.crouching ? ` · ${L('انحناء', 'Crouch')}` : ''}
                      {isPlayerClimbing ? ` · ${L('تسلق', 'Climb')}` : ''}
                    </span>
                    <span className="whitespace-nowrap font-semibold text-teal-300">
                      {L('تركيز', 'FOC')} {Math.round(snapshot.player.focus)}/{snapshot.player.maxFocus}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${shieldPct}%` }} />
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full transition-all duration-150 ${snapshot.player.focus < 30 ? 'bg-amber-400' : 'bg-teal-400'}`}
                        style={{ width: `${focusPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Combo / Counterplay Banner on Desktop */}
              {!isCompact && (() => {
                const partners = getSuggestedComboPartners(snapshot.activeDiscipline);
                const rivalRes = snapshot.nearestRival?.resonance;
                const rivalDisc: ScientificDiscipline | null =
                  rivalRes === 'optics'
                    ? 'optics'
                    : rivalRes === 'energy'
                      ? 'electricity'
                      : rivalRes === 'physics'
                        ? 'mechanics'
                        : null;
                const tip = rivalDisc
                  ? getLiveCounterplayTip(snapshot.activeDiscipline, rivalDisc, activeWorldEventId)
                  : null;
                const hasSynergy = (snapshot.appliedSynergy?.activeCount ?? 0) > 0;
                if (partners.length === 0 && !tip && !hasSynergy) return null;
                const p0 = partners[0];
                const actMeta = DISCIPLINE_META[snapshot.activeDiscipline];
                const actPlay = DISCIPLINE_PLAYSTYLES[snapshot.activeDiscipline];
                const counterMeta = DISCIPLINE_META[actPlay.counters];
                const activeArena = findNearestCompetitiveArena(snapshot.player.x, snapshot.player.z);
                const partMeta = p0 ? DISCIPLINE_META[p0.partnerDiscipline] : null;
                return (
                  <div className="flex w-full flex-wrap items-center justify-center gap-1.5">
                    <div
                      data-testid="active-arena-chip"
                      title={L(
                        `${actPlay.realFactAr} — تأثير اللعب: ${actPlay.gameEffectAr}`,
                        `${actPlay.realFactEn} — Game Effect: ${actPlay.gameEffectEn}`,
                      )}
                      className="hidden items-center gap-1.5 rounded-md border border-sky-400/30 bg-[#081c26]/95 px-2 py-0.5 text-[10px] font-semibold text-sky-200 sm:flex"
                    >
                      <span>🏟️</span>
                      <span className="max-w-[140px] truncate">{L(activeArena.nameAr, activeArena.nameEn)}</span>
                      <span className="text-slate-500">·</span>
                      <span dir="ltr" className="inline-flex items-center gap-1 whitespace-nowrap">
                        <span style={{ color: actMeta.colorHex }}>{actMeta.shortIcon}</span>
                        <span className="text-slate-400">▸</span>
                        <span style={{ color: counterMeta.colorHex }}>{counterMeta.shortIcon}</span>
                      </span>
                    </div>
                    {hasSynergy && (
                      <div className="flex items-center gap-1 rounded-md border border-emerald-400/35 bg-[#062119]/95 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                        <span>🧪</span>
                        <span>{L(snapshot.appliedSynergy.tierLabelAr, snapshot.appliedSynergy.tierLabelEn)}</span>
                        <span className="font-mono-num text-emerald-300">
                          +{Math.round(snapshot.appliedSynergy.powerBonusRatio * 100)}%
                        </span>
                      </div>
                    )}
                    {p0 && partMeta && (
                      <div className="hidden items-center gap-1.5 rounded-md border border-teal-500/25 bg-[#0a1d27]/95 px-2 py-0.5 text-[10px] text-teal-200 md:flex">
                        <span className="font-bold text-amber-300">T{snapshot.abilityTier.tier}</span>
                        <span className="text-slate-500">·</span>
                        <span>{L('دمج:', 'Combo:')}</span>
                        <span style={{ color: actMeta.colorHex }}>{actMeta.shortIcon}</span>
                        <span>+</span>
                        <span style={{ color: partMeta.colorHex }}>{partMeta.shortIcon}</span>
                        <span className="font-bold text-slate-100">{L(p0.combo.nameAr, p0.combo.nameEn)}</span>
                      </div>
                    )}
                    {tip && (
                      <div
                        className={`flex max-w-full items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                          tip.playerHasAdvantage
                            ? 'border-emerald-400/45 bg-[#062119]/95 text-emerald-200'
                            : 'border-amber-400/45 bg-[#221706]/95 text-amber-200'
                        }`}
                      >
                        <span className="truncate">{L(tip.tipAr, tip.tipEn)}</span>
                        <button
                          type="button"
                          onClick={() => speakCounterplay(lang === 'ar' ? tip.voiceAr : tip.voiceEn, lang === 'ar')}
                          aria-label={L('نطق التلميح التكتيكي', 'Speak Tactical Hint')}
                          className="shrink-0 cursor-pointer rounded bg-white/10 px-1 text-[9px] hover:bg-white/20"
                        >
                          🔊
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {renderAbilityStrip(isCompact)}

              {commsOpen && activeRoom && (
                <div className="flex flex-wrap items-center justify-center gap-1 border-t border-slate-700/60 pt-1.5">
                  {[
                    { id: 'hello', ar: 'مرحبًا!', en: 'Hello!' },
                    { id: 'lets_go', ar: 'للأكاديمية!', en: 'To Academy!' },
                    { id: 'need_shield', ar: 'أحتاج درعًا', en: 'Need Shield' },
                    { id: 'help_revive', ar: 'سأنقذك', en: 'Reviving' },
                    { id: 'airdrop', ar: 'إمداد جوي', en: 'Airdrop' },
                    { id: 'gg', ar: 'مواجهة رائعة', en: 'Great Duel' },
                  ].map((pr) => (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => {
                        onSendPresetChat(pr.id);
                        setCommsOpen(false);
                      }}
                      className="cursor-pointer rounded border border-teal-400/40 bg-slate-900 px-2 py-1 text-[10px] font-bold text-teal-200 hover:bg-teal-600/30"
                    >
                      {L(pr.ar, pr.en)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {touchLayout.joystickSide === 'left' ? renderRightActionCluster() : renderJoystickCluster()}
        </div>
      </div>

      {/* Downed Alert */}
      {snapshot.player.status === 'downed' && (
        <div className="pointer-events-none absolute inset-x-0 top-1/3 z-20 flex justify-center">
          <div className="rounded-xl border border-amber-400/60 bg-[#1a1506]/95 px-6 py-4 text-center shadow-2xl">
            <div className="text-lg font-extrabold text-amber-300">
              {L('انخفض تركيزك — زميلك في طريقه لإنقاذك!', 'Focus depleted — teammate en route!')}
            </div>
            <div className="mt-1 font-mono-num text-sm text-slate-200">
              {Math.ceil(snapshot.player.downedTimer)}s
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
