import { useEffect, useState } from 'react';
import { MapId } from '../core/catalog';
import {
  getServerStatusDisplay,
  ServerConnectionState,
} from '../core/deviceAndHudConfig';
import { MatchMode } from '../core/matchEngine';
import {
  ClubInfo,
  DailyEventInfo,
  FriendInfo,
  LeaderboardEntry,
  LiveWorldStatus,
  MatchRecordEntry,
  MultiplayerRoomInfo,
  OnlineAccount,
  onlineClient,
  TournamentInfo,
} from '../core/onlineClient';
import { PlayerProfile } from '../core/profileStore';

type HubTab = 'rooms' | 'rankings' | 'tournaments' | 'social' | 'events' | 'safety';

interface GlobalHubModalProps {
  arabic: boolean;
  L: (ar: string, en: string) => string;
  profile: PlayerProfile;
  onlineAccount: OnlineAccount | null;
  wsConnected: boolean;
  connectionState?: ServerConnectionState;
  onRetryConnection?: () => void;
  activeRoom: MultiplayerRoomInfo | null;
  matchmakingQueued?: boolean;
  matchmakingQueueSize?: number;
  selectedMode: MatchMode;
  selectedMap: MapId;
  onRefreshAccount: () => Promise<void>;
  onUpdateAccount: (displayName: string, ageBracket: 'child' | 'teen' | 'adult') => Promise<void>;
  onCreateRoom: (isPublic: boolean) => void;
  onQuickExplore?: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onToggleReady: (ready: boolean) => void;
  onStartRoomMatch: () => void;
  onJoinMatchmaking?: () => void;
  onLeaveMatchmaking?: () => void;
  onClose: () => void;
}

const BADGE_META: Record<string, { ar: string; en: string }> = {
  'first-duel': { ar: 'أول مواجهة علمية', en: 'First Duel Victory' },
  'science-champion': { ar: 'بطل العلوم (5 مواجهات)', en: 'Science Champion (5)' },
  'first-victory': { ar: 'أول انتصار في المباراة', en: 'First Match Win' },
  'team-rescuer': { ar: 'منقذ الفريق', en: 'Team Rescuer' },
  'gear-collector': { ar: 'جامع المعدات النادرة', en: 'Gear Collector' },
  'rising-scholar': { ar: 'العالِم الصاعد', en: 'Rising Scholar' },
};

const SAFE_PRESETS: { id: string; ar: string; en: string }[] = [
  { id: 'hello', ar: 'مرحبًا!', en: 'Hello!' },
  { id: 'lets_go', ar: 'نحو الأكاديمية!', en: 'To Academy!' },
  { id: 'need_shield', ar: 'أحتاج درعًا', en: 'Need Shield' },
  { id: 'help_revive', ar: 'سأنقذك حالًا', en: 'Reviving!' },
  { id: 'airdrop', ar: 'إمداد جوي!', en: 'Airdrop!' },
  { id: 'gg', ar: 'مواجهة رائعة!', en: 'Good Duel!' },
];

export function GlobalHubModal({
  arabic,
  L,
  profile,
  onlineAccount,
  wsConnected,
  connectionState,
  onRetryConnection,
  activeRoom,
  matchmakingQueued = false,
  matchmakingQueueSize = 0,
  selectedMode,
  selectedMap,
  onRefreshAccount,
  onUpdateAccount,
  onCreateRoom,
  onQuickExplore,
  onJoinRoom,
  onLeaveRoom,
  onToggleReady,
  onStartRoomMatch,
  onJoinMatchmaking,
  onLeaveMatchmaking,
  onClose,
}: GlobalHubModalProps) {
  const [tab, setTab] = useState<HubTab>('rooms');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [publicRooms, setPublicRooms] = useState<MultiplayerRoomInfo[]>([]);
  const [liveWorld, setLiveWorld] = useState<LiveWorldStatus | null>(null);
  const [leaderboard, setLeaderboard] = useState<{ seasonNameAr: string; seasonNameEn: string; entries: LeaderboardEntry[] } | null>(null);
  const [matchHistory, setMatchHistory] = useState<MatchRecordEntry[]>([]);
  const [tournaments, setTournaments] = useState<TournamentInfo[]>([]);
  const [selectedStandings, setSelectedStandings] = useState<{
    tournamentId: string;
    titleAr: string;
    titleEn: string;
    standings: {
      rank: number;
      id: string;
      displayName: string;
      countryCode: string;
      ageBracket: 'child' | 'teen' | 'adult';
      rating: number;
      seasonXp: number;
      wins: number;
    }[];
  } | null>(null);
  const [dailyEvents, setDailyEvents] = useState<DailyEventInfo[]>([]);
  const [friends, setFriends] = useState<FriendInfo[]>([]);
  const [clubs, setClubs] = useState<ClubInfo[]>([]);
  const [friendInput, setFriendInput] = useState('');
  const [clubName, setClubName] = useState('');
  const [clubTag, setClubTag] = useState('RTQ');
  const [nameInput, setNameInput] = useState(onlineAccount?.displayName ?? '');
  const [ageBracket, setAgeBracket] = useState<'child' | 'teen' | 'adult'>(onlineAccount?.ageBracket ?? 'child');
  const [handleInput, setHandleInput] = useState(onlineAccount?.handle ?? '');
  const [passwordInput, setPasswordInput] = useState('');
  const [issuedRecoveryCode, setIssuedRecoveryCode] = useState('');
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [showRecoverForm, setShowRecoverForm] = useState(false);
  const [appealReason, setAppealReason] = useState('');
  const [myAppeals, setMyAppeals] = useState<Array<{ id: string; reason: string; status: string; createdAt: number }>>([]);
  const [reportCategory, setReportCategory] = useState<'harassment' | 'inappropriate_name' | 'cheating' | 'privacy' | 'unsafe_behavior' | 'other'>('unsafe_behavior');
  const [reportReason, setReportReason] = useState('');
  const [reportTargetId, setReportTargetId] = useState('');
  const [myReports, setMyReports] = useState<Array<{ id: string; category: string; status: string; createdAt: number }>>([]);
  const [statusMsg, setStatusMsg] = useState('');

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(''), 2600);
  };

  useEffect(() => {
    setNameInput(onlineAccount?.displayName ?? '');
    if (onlineAccount?.ageBracket) setAgeBracket(onlineAccount.ageBracket);
  }, [onlineAccount]);

  useEffect(() => {
    if (!wsConnected) return;
    let active = true;
    const load = async () => {
      if (tab === 'rooms') {
        const [roomsRes, liveRes] = await Promise.all([
          onlineClient.fetchPublicRooms(),
          onlineClient.fetchLiveWorldStatus(),
        ]);
        if (active) {
          setPublicRooms(roomsRes.rooms);
          if (liveRes) setLiveWorld(liveRes);
        }
      } else if (tab === 'rankings') {
        const [lbRes, histRes] = await Promise.all([
          onlineClient.fetchLeaderboards(),
          onlineClient.fetchMatchHistory(),
        ]);
        if (active) {
          setLeaderboard(lbRes);
          setMatchHistory(histRes);
        }
      } else if (tab === 'tournaments') {
        const res = await onlineClient.fetchTournaments();
        if (active) setTournaments(res);
      } else if (tab === 'events') {
        const res = await onlineClient.fetchDailyStatus();
        if (active) setDailyEvents(res);
      } else if (tab === 'social') {
        const [fRes, cRes] = await Promise.all([onlineClient.fetchFriends(), onlineClient.fetchClubs()]);
        if (active) {
          setFriends(fRes);
          setClubs(cRes);
        }
      } else if (tab === 'safety') {
        const [reps, apps] = await Promise.all([
          onlineClient.fetchMyReports(),
          onlineClient.fetchMyAppeals(),
        ]);
        if (active) {
          setMyReports(reps);
          setMyAppeals(apps);
        }
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [tab, activeRoom, wsConnected]);

  const myPlayerInRoom = activeRoom?.players.find((p) => p.id === onlineAccount?.id);
  const isHost = Boolean(activeRoom && onlineAccount && activeRoom.hostId === onlineAccount.id);

  const tabs: { id: HubTab; ar: string; en: string }[] = [
    { id: 'rooms', ar: 'الغرف المباشرة', en: 'Live Rooms' },
    { id: 'rankings', ar: 'الموسم والتصنيف', en: 'Rankings' },
    { id: 'tournaments', ar: 'البطولات', en: 'Tournaments' },
    { id: 'social', ar: 'الأصدقاء والأندية', en: 'Social & Clubs' },
    { id: 'events', ar: 'التحديات اليومية', en: 'Daily Events' },
    { id: 'safety', ar: 'الأمان والشارات', en: 'Badges & Safety' },
  ];

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060f14]/86 p-2 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={L('مركز رتقاء العالمي للتنافس والمجتمع', 'Rtiqa Global Competitive Hub')}
        dir={arabic ? 'rtl' : 'ltr'}
        className="flex max-h-[92vh] w-full max-w-[780px] flex-col rounded-xl border border-teal-400/35 bg-[#0d1d25] shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/70 px-4 py-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-50 sm:text-lg">
              {L('مركز رتقاء العالمي للتنافس والمجتمع', 'Rtiqa Global Competitive Hub')}
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-300 font-mono-num">
              {(() => {
                const effectiveState: ServerConnectionState =
                  connectionState ?? (wsConnected ? 'online' : 'offline_unreachable');
                const status = getServerStatusDisplay(effectiveState, arabic);
                return (
                  <>
                    <span
                      className={`font-bold ${
                        status.tone === 'ok'
                          ? 'text-emerald-300'
                          : status.tone === 'checking'
                            ? 'text-sky-200'
                            : 'text-amber-300'
                      }`}
                    >
                      {status.label}
                    </span>
                    {status.canRetry && onRetryConnection && (
                      <button
                        type="button"
                        onClick={onRetryConnection}
                        className="cursor-pointer rounded border border-amber-300/50 bg-amber-500/20 px-2 py-0.5 font-sans text-[10px] font-bold text-amber-100 hover:bg-amber-500/35"
                      >
                        {L('إعادة الاتصال', 'Retry')}
                      </button>
                    )}
                  </>
                );
              })()}
              {liveWorld && (
                <>
                  <span>·</span>
                  <span className="text-sky-300">
                    {L(`${liveWorld.onlineExplorers} نشطون`, `${liveWorld.onlineExplorers} Active`)}
                  </span>
                </>
              )}
              {onlineAccount && (
                <>
                  <span>·</span>
                  <span className="text-teal-300">{onlineAccount.id}</span>
                  <span>·</span>
                  <span style={{ color: onlineAccount.rank.color }}>
                    {L(onlineAccount.rank.ar, onlineAccount.rank.en)} ({onlineAccount.rating})
                  </span>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={L('إغلاق مركز رتقاء العالمي', 'Close Rtiqa Global Hub')}
            className="cursor-pointer rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700"
          >
            {L('إغلاق', 'Close')}
          </button>
        </div>

        {/* Navigation Tabs */}
        <div role="tablist" aria-label={L('أقسام مركز رتقاء', 'Global Hub Sections')} className="flex flex-wrap gap-1 border-b border-slate-700/60 bg-[#09151b] px-3 py-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                tab === t.id ? 'bg-teal-500 text-slate-950' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {L(t.ar, t.en)}
            </button>
          ))}
        </div>

        {statusMsg && (
          <div className="bg-emerald-500/15 px-4 py-1.5 text-center text-xs font-semibold text-emerald-200 border-b border-emerald-400/25">
            {statusMsg}
          </div>
        )}

        {/* Body */}
        <div className="rtiqa-scroll flex-1 overflow-y-auto p-4 space-y-4">
          {/* LIVE ROOMS */}
          {tab === 'rooms' && (
            <div className="space-y-4">
              {activeRoom ? (
                <div className="rounded-xl border border-teal-400/40 bg-[#0a1b22] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-400">{L('رمز الغرفة المباشرة', 'Active Room Code')}</div>
                      <div className="font-mono-num text-2xl font-extrabold text-amber-300">{activeRoom.code}</div>
                      <div className="text-[11px] text-teal-200">
                        {activeRoom.mode.toUpperCase()} · {activeRoom.mapId} · {activeRoom.playerCount}/{activeRoom.maxPlayers}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(activeRoom.code).catch(() => {});
                          showToast(L('تم نسخ رمز الغرفة!', 'Room code copied!'));
                        }}
                        className="cursor-pointer rounded-lg bg-slate-700 px-3 py-2 text-xs font-bold text-slate-100 hover:bg-slate-600"
                      >
                        {L('نسخ الرمز', 'Copy Code')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleReady(!myPlayerInRoom?.ready)}
                        className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-bold ${
                          myPlayerInRoom?.ready ? 'bg-emerald-500 text-slate-950' : 'bg-sky-500 text-slate-950'
                        }`}
                      >
                        {myPlayerInRoom?.ready ? L('جاهز ✓', 'Ready ✓') : L('إعلان الجاهزية', 'Set Ready')}
                      </button>
                      {isHost && (
                        <button
                          type="button"
                          onClick={onStartRoomMatch}
                          className="cursor-pointer rounded-lg bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
                        >
                          {L('بدء المباراة للجميع', 'Start Match')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onLeaveRoom}
                        className="cursor-pointer rounded-lg bg-rose-600/80 px-3 py-2 text-xs font-bold text-white hover:bg-rose-500"
                      >
                        {L('مغادرة', 'Leave')}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {activeRoom.players.map((pl) => (
                      <div key={pl.id} className="flex items-center justify-between rounded-lg border border-slate-700/70 bg-slate-900/70 px-3 py-2 text-xs">
                        <div>
                          <div className="font-bold text-slate-100">
                            {pl.displayName} {pl.id === activeRoom.hostId ? '👑' : ''}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono-num">
                            {pl.id} · {L(`فريق ${pl.teamId}`, `Team ${pl.teamId}`)}
                          </div>
                        </div>
                        <span className={`text-[10px] font-bold ${pl.ready ? 'text-emerald-300' : 'text-amber-300'}`}>
                          {pl.ready ? L('جاهز', 'READY') : L('ينتظر', 'WAIT')}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Child-Safe Quick Preset Reactions */}
                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold text-slate-300">
                      {L('رسائل جاهزة آمنة (بدون دردشة مفتوحة لحماية الأطفال)', 'Safe Preset Messages (Child-Safe)')}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SAFE_PRESETS.map((pr) => (
                        <button
                          key={pr.id}
                          type="button"
                          onClick={() => onlineClient.sendPresetMessage(pr.id)}
                          className="cursor-pointer rounded border border-teal-400/35 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-teal-100 hover:bg-teal-600/30"
                        >
                          {L(pr.ar, pr.en)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* One-click Live Shared Explore World */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-400/40 bg-teal-500/12 p-3.5">
                    <div>
                      <div className="text-sm font-extrabold text-teal-200">
                        {L('عالم الاستكشاف الحيّ المشترك (أونلاين)', 'Shared Live Explore World (Online)')}
                      </div>
                      <div className="text-[11px] text-teal-100/80">
                        {L(
                          'ادخل فورًا عالم رتقاء الحي مع مستكشفين حقيقيين ومركبات وقطار كهربائي ومهام علمية.',
                          'Drop straight into the persistent online world with real explorers, Sky-Train, and NPC quests.',
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!wsConnected}
                      onClick={() => onQuickExplore?.()}
                      className="cursor-pointer rounded-lg bg-teal-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-teal-300 disabled:opacity-40"
                    >
                      {L('دخول العالم المشترك', 'Enter Live World')}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/12 p-3.5">
                    <div>
                      <div className="text-sm font-extrabold text-amber-200">
                        {L('المطابقة العالمية التلقائية (خادم موثوق)', 'Global Auto-Matchmaking (Server-Authoritative)')}
                      </div>
                      <div className="text-[11px] text-amber-100/80">
                        {L(
                          'يقرنك بلاعبين حقيقيين حول العالم ويكمل بالذكاء الاصطناعي المتنوع إذا قل العدد.',
                          'Pairs real players worldwide and fills open slots with diverse smart AI archetypes.',
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!wsConnected}
                      onClick={() => {
                        if (matchmakingQueued) {
                          if (onLeaveMatchmaking) onLeaveMatchmaking();
                          else onlineClient.leaveMatchmaking();
                          showToast(L('تم إلغاء البحث عن مباراة.', 'Matchmaking canceled.'));
                        } else {
                          if (onJoinMatchmaking) onJoinMatchmaking();
                          else onlineClient.joinMatchmaking(selectedMode, selectedMap, profile.appearance.jacketColor);
                          showToast(L('تم الانضمام لطابور المطابقة العالمية...', 'Joined global matchmaking queue...'));
                        }
                      }}
                      className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-extrabold disabled:opacity-40 ${
                        matchmakingQueued
                          ? 'border border-amber-300 bg-slate-900 text-amber-200 hover:bg-slate-800'
                          : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                      }`}
                    >
                      {matchmakingQueued
                        ? L(`جاري البحث (${matchmakingQueueSize}) · إلغاء`, `Searching (${matchmakingQueueSize}) · Cancel`)
                        : L('ابحث عن مباراة الآن', 'Find Global Match')}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-700/70 bg-slate-900/60 p-4 space-y-2.5">
                    <div className="text-sm font-bold text-slate-100">{L('إنشاء غرفة جديدة', 'Create Live Room')}</div>
                    <div className="text-[11px] text-slate-400">
                      {L(`الإعداد الحالي: ${selectedMode} · ${selectedMap}`, `Current setup: ${selectedMode} · ${selectedMap}`)}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={!wsConnected}
                        onClick={() => onCreateRoom(true)}
                        className="flex-1 cursor-pointer rounded-lg bg-teal-500 py-2 text-xs font-extrabold text-slate-950 hover:bg-teal-400 disabled:opacity-40"
                      >
                        {L('غرفة عامة', 'Public Room')}
                      </button>
                      <button
                        type="button"
                        disabled={!wsConnected}
                        onClick={() => onCreateRoom(false)}
                        className="flex-1 cursor-pointer rounded-lg bg-amber-400 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-40"
                      >
                        {L('غرفة خاصة', 'Private Room')}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-700/70 bg-slate-900/60 p-4 space-y-2.5">
                    <div className="text-sm font-bold text-slate-100">{L('الانضمام برمز غرفة', 'Join with Room Code')}</div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={roomCodeInput}
                        onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                        placeholder="RTQ-XXXXXX"
                        className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono-num text-slate-100 uppercase"
                      />
                      <button
                        type="button"
                        disabled={!wsConnected || roomCodeInput.trim().length < 4}
                        onClick={() => onJoinRoom(roomCodeInput)}
                        className="cursor-pointer rounded-lg bg-sky-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-sky-400 disabled:opacity-40"
                      >
                        {L('دخول', 'Join')}
                      </button>
                    </div>
                  </div>
                  </div>
                </div>
              )}

              <div>
                <div className="mb-2 text-xs font-bold text-slate-200">{L('الغرف العامة المتاحة الآن', 'Open Public Rooms')}</div>
                {publicRooms.length === 0 ? (
                  <div className="rounded-lg border border-slate-700/60 bg-slate-900/40 p-3 text-xs text-slate-400">
                    {L('لا توجد غرف عامة منتظرة الآن — أنشئ غرفة أو ادخل عالم الاستكشاف المشترك أعلاه فورًا.', 'No waiting public rooms — create a room or enter Shared Live World above right away.')}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {publicRooms.map((r) => (
                      <div key={r.code} className="flex items-center justify-between rounded-lg border border-slate-700/70 bg-slate-900/60 px-3 py-2 text-xs">
                        <div>
                          <span className="font-mono-num font-bold text-amber-300">{r.code}</span>
                          <span className="mx-2 text-slate-500">·</span>
                          <span className="text-slate-200">{r.mode} / {r.mapId}</span>
                          <span className="mx-2 text-slate-500">·</span>
                          <span className="font-mono-num text-teal-300">{r.playerCount}/{r.maxPlayers}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onJoinRoom(r.code)}
                          className="cursor-pointer rounded bg-teal-500 px-3 py-1 text-[11px] font-bold text-slate-950 hover:bg-teal-400"
                        >
                          {L('انضمام', 'Join')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {liveWorld && liveWorld.feed.length > 0 && (
                <div className="border-t border-slate-700/60 pt-3">
                  <div className="mb-2 text-xs font-bold text-slate-200">
                    {L('النشاط العالمي المباشر', 'Live Global World Feed')}
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {liveWorld.feed.slice(0, 8).map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between rounded-lg border border-slate-700/50 bg-slate-900/50 px-3 py-1.5 text-[11px]">
                        <span className="text-slate-200">{L(ev.textAr, ev.textEn)}</span>
                        <span className="text-[10px] text-slate-400 font-mono-num">
                          {new Date(ev.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* RANKINGS & SEASONS */}
          {tab === 'rankings' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5">
                <div>
                  <div className="text-sm font-bold text-amber-200">
                    {leaderboard ? L(leaderboard.seasonNameAr, leaderboard.seasonNameEn) : L('الموسم 1 — فجر الابتكار', 'Season 1 — Dawn of Innovation')}
                  </div>
                  <div className="text-[11px] text-amber-100/80">
                    {L('تقييم موثّق بالخادم مع فحوصات مكافحة الغش', 'Server-validated seasonal ratings with anti-cheat bounds')}
                  </div>
                </div>
                <div className="text-end font-mono-num text-xs text-slate-200">
                  <div>{L('مبارياتك المحلية', 'Local Matches')}: {profile.matchesPlayed}</div>
                  <div>{L('انتصاراتك', 'Wins')}: {profile.wins} · {L('مواجهاتك', 'Duels')}: {profile.duelsWon}</div>
                </div>
              </div>

              {!leaderboard || leaderboard.entries.length === 0 ? (
                <div className="rounded-lg border border-slate-700/60 bg-slate-900/40 p-4 text-xs text-slate-300">
                  {L('لا توجد سجلات تنافسية مسجلة على الخادم بعد — أكمل أول مباراة لتحصل على تقييمك الموسمي!', 'No server-recorded matches yet — finish your first match to enter the season ladder!')}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {leaderboard.entries.map((entry) => (
                    <div
                      key={entry.id}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                        entry.id === onlineAccount?.id ? 'border-teal-400 bg-teal-500/15' : 'border-slate-700/60 bg-slate-900/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 text-center font-mono-num font-extrabold text-amber-300">#{entry.rankPosition}</span>
                        <div>
                          <div className="font-bold text-slate-100">{entry.displayName}</div>
                          <div className="text-[10px] text-slate-400 font-mono-num">{entry.id} · {entry.countryCode}</div>
                        </div>
                      </div>
                      <div className="text-end font-mono-num">
                        <div className="font-bold" style={{ color: entry.tier.color }}>
                          {entry.rating} · {L(entry.tier.ar, entry.tier.en)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {L(`انتصارات ${entry.wins} · مواجهات ${entry.duelsWon}`, `W ${entry.wins} · D ${entry.duelsWon}`)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Server-Recorded Match History */}
              <div className="border-t border-slate-700/60 pt-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-slate-200">
                    {L('سجل المباريات المحفوظ', 'Saved Match History')}
                  </div>
                  <span className="text-[10px] text-slate-400">
                    {L('يُغيّر التقييم التنافسي فقط في الخادم الموثوق', 'Rating changes only in server-authoritative matches')}
                  </span>
                </div>
                {matchHistory.length === 0 ? (
                  <div className="rounded-lg border border-slate-700/50 bg-slate-900/40 p-3 text-[11px] text-slate-400">
                    {L('لا توجد مباريات مسجلة بعد لهذا الحساب.', 'No saved matches recorded for this account yet.')}
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {matchHistory.slice(0, 12).map((rec) => (
                      <div
                        key={rec.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700/60 bg-slate-900/50 px-3 py-2 text-[11px]"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              rec.serverAuthoritative
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-slate-700/70 text-slate-300'
                            }`}
                          >
                            {rec.serverAuthoritative ? L('خادم موثوق', 'Authoritative') : L('تدريب محلي', 'Practice')}
                          </span>
                          <span className="font-bold text-slate-100">
                            {rec.victory ? L('انتصار', 'Victory') : L('مشاركة', 'Finished')} · {rec.mode}
                          </span>
                          <span className="text-slate-400 font-mono-num">
                            {rec.roomCode ? rec.roomCode : rec.mapId}
                          </span>
                        </div>
                        <div className="font-mono-num text-end">
                          <span className="text-sky-300">+{rec.verifiedXp} XP</span>
                          <span className="mx-1.5 text-slate-600">·</span>
                          <span
                            className={
                              rec.ratingDelta > 0
                                ? 'text-emerald-300'
                                : rec.ratingDelta < 0
                                  ? 'text-rose-300'
                                  : 'text-slate-400'
                            }
                          >
                            {rec.ratingDelta >= 0 ? `+${rec.ratingDelta}` : rec.ratingDelta} RTG
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TOURNAMENTS */}
          {tab === 'tournaments' && (
            <div className="space-y-2.5">
              {tournaments.map((t) => {
                const registered = Boolean(onlineAccount?.registeredTournaments.includes(t.id));
                return (
                  <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700/70 bg-slate-900/60 p-3.5">
                    <div>
                      <div className="text-sm font-bold text-slate-50">{L(t.titleAr, t.titleEn)}</div>
                      <div className="mt-0.5 text-[11px] text-teal-300">
                        {t.mode.toUpperCase()} · {t.mapId} · {L(t.prizeBadgeAr, t.prizeBadgeEn)}
                      </div>
                      <div className="mt-0.5 font-mono-num text-[10px] text-slate-400">
                        {L(`المشاركون: ${t.participantCount}/${t.maxParticipants}`, `Registered: ${t.participantCount}/${t.maxParticipants}`)} · {t.startsAt.slice(0, 10)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          if (selectedStandings?.tournamentId === t.id) {
                            setSelectedStandings(null);
                            return;
                          }
                          const data = await onlineClient.fetchTournamentStandings(t.id);
                          if (data) setSelectedStandings(data);
                        }}
                        className="cursor-pointer rounded-lg border border-sky-400/50 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/30"
                      >
                        {selectedStandings?.tournamentId === t.id ? L('إخفاء الترتيب', 'Hide') : L('الترتيب', 'Standings')}
                      </button>
                      <button
                        type="button"
                        disabled={registered || !onlineAccount || !wsConnected}
                        onClick={async () => {
                          const ok = await onlineClient.registerTournament(t.id);
                          if (ok) {
                            showToast(L('تم تسجيلك في البطولة بنجاح!', 'Registered for tournament!'));
                            await onRefreshAccount();
                            setTournaments(await onlineClient.fetchTournaments());
                          }
                        }}
                        className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45 ${
                          registered ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40' : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        }`}
                      >
                        {registered ? L('مسجل ✓', 'Registered ✓') : L('سجّل الآن', 'Register')}
                      </button>
                    </div>
                    {selectedStandings?.tournamentId === t.id && (
                      <div className="mt-2 w-full rounded-lg border border-slate-700/70 bg-slate-950/75 p-2.5 text-[11px]">
                        <div className="mb-1.5 font-bold text-sky-200">
                          {L('ترتيب المتنافسين (حسب الفئة العمرية والتصنيف)', 'Tournament Standings (Age & Rating)')}
                        </div>
                        {selectedStandings.standings.length === 0 ? (
                          <div className="text-slate-400">
                            {L('لا يوجد متسابقون مسجلون بعد — كن الأول!', 'No participants yet — be the first to register!')}
                          </div>
                        ) : (
                          <div className="space-y-1">
                            {selectedStandings.standings.slice(0, 10).map((row) => (
                              <div key={row.id} className="flex items-center justify-between gap-2 rounded bg-slate-900/70 px-2 py-1 font-mono-num">
                                <span className="text-slate-200">
                                  #{row.rank} {row.displayName} <span className="text-[10px] text-slate-400">({row.countryCode} · {row.ageBracket})</span>
                                </span>
                                <span className="text-amber-300">{row.rating} ELO · {row.wins}W</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* SOCIAL: FRIENDS & CLUBS */}
          {tab === 'social' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-slate-700/70 bg-slate-900/50 p-3.5">
                <div className="text-sm font-bold text-slate-100">{L('الأصدقاء', 'Friends')}</div>
                <div className="text-[11px] text-slate-400">
                  {L('معرّفك للمشاركة:', 'Your Explorer ID:')}{' '}
                  <span className="font-mono-num font-bold text-teal-300">{onlineAccount?.id ?? 'Offline'}</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={friendInput}
                    onChange={(e) => setFriendInput(e.target.value.toUpperCase())}
                    placeholder="EX-XXXXXX"
                    className="flex-1 rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-mono-num text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={!wsConnected || friendInput.trim().length < 4}
                    onClick={async () => {
                      const ok = await onlineClient.addFriend(friendInput);
                      if (ok) {
                        setFriendInput('');
                        setFriends(await onlineClient.fetchFriends());
                        showToast(L('تمت إضافة الصديق!', 'Friend added!'));
                      } else {
                        showToast(L('لم يتم العثور على المعرّف', 'Explorer ID not found'));
                      }
                    }}
                    className="cursor-pointer rounded bg-teal-500 px-3 py-1.5 text-xs font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {L('إضافة', 'Add')}
                  </button>
                </div>
                <div className="space-y-1.5">
                  {friends.length === 0 ? (
                    <div className="text-[11px] text-slate-400">{L('لا يوجد أصدقاء مضافون بعد.', 'No friends added yet.')}</div>
                  ) : (
                    friends.map((f) => (
                      <div key={f.id} className="flex items-center justify-between rounded bg-slate-800/70 px-2.5 py-1.5 text-xs">
                        <span className="font-semibold text-slate-100">{f.displayName}</span>
                        <span className={`text-[10px] font-bold ${f.online ? 'text-emerald-300' : 'text-slate-400'}`}>
                          {f.online ? L('متصل', 'Online') : L('غير متصل', 'Offline')}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-slate-700/70 bg-slate-900/50 p-3.5">
                <div className="text-sm font-bold text-slate-100">{L('الأندية العلمية', 'Science Clubs')}</div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={clubName}
                    onChange={(e) => setClubName(e.target.value)}
                    placeholder={L('اسم النادي', 'Club name')}
                    className="flex-1 rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                  />
                  <input
                    type="text"
                    value={clubTag}
                    maxLength={4}
                    onChange={(e) => setClubTag(e.target.value.toUpperCase())}
                    className="w-14 rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-center text-xs font-mono-num text-amber-300"
                  />
                  <button
                    type="button"
                    disabled={!wsConnected || clubName.trim().length < 2}
                    onClick={async () => {
                      if (clubName.trim().length < 2) return;
                      const ok = await onlineClient.createClub(clubName, clubTag, '');
                      if (ok) {
                        setClubName('');
                        setClubs(await onlineClient.fetchClubs());
                        await onRefreshAccount();
                        showToast(L('تم إنشاء النادي!', 'Club created!'));
                      }
                    }}
                    className="cursor-pointer rounded bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {L('إنشاء', 'Create')}
                  </button>
                </div>
                <div className="space-y-1.5">
                  {clubs.map((c) => {
                    const joined = onlineAccount?.clubId === c.id;
                    return (
                      <div key={c.id} className="flex items-center justify-between gap-2 rounded bg-slate-800/70 px-2.5 py-2 text-xs">
                        <div className="min-w-0">
                          <div className="truncate font-bold text-slate-100">
                            <span className="font-mono-num text-amber-300">[{c.tag}]</span> {c.name}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono-num">
                            {L(`الأعضاء ${c.memberCount} · نقاط ${c.totalRating}`, `Members ${c.memberCount} · Rating ${c.totalRating}`)}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={joined || !wsConnected}
                          onClick={async () => {
                            const ok = await onlineClient.joinClub(c.id);
                            if (ok) {
                              setClubs(await onlineClient.fetchClubs());
                              await onRefreshAccount();
                              showToast(L('تم الانضمام للنادي!', 'Joined club!'));
                            }
                          }}
                          className={`cursor-pointer rounded px-2.5 py-1 text-[10px] font-bold disabled:cursor-not-allowed disabled:opacity-45 ${
                            joined ? 'bg-emerald-500/25 text-emerald-300' : 'bg-sky-500 text-slate-950'
                          }`}
                        >
                          {joined ? L('عضو ✓', 'Member ✓') : L('انضم', 'Join')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* DAILY EVENTS */}
          {tab === 'events' && (
            <div className="space-y-2.5">
              {dailyEvents.map((ev) => {
                const done = Boolean(ev.claimed || onlineAccount?.completedDailyIds.includes(ev.id));
                const qualified = Boolean(ev.qualified);
                return (
                  <div key={ev.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700/70 bg-slate-900/60 p-3.5">
                    <div>
                      <div className="text-sm font-bold text-slate-100">{L(ev.titleAr, ev.titleEn)}</div>
                      <div className="text-xs text-slate-300">{L(ev.descAr, ev.descEn)}</div>
                      <div className="mt-1 font-mono-num text-[11px] text-amber-300">
                        +{ev.rewardXp} Season XP · +{ev.rewardRating} Rating
                      </div>
                    </div>
                    {done ? (
                      <span className="rounded-lg bg-emerald-500/25 px-3 py-1.5 text-xs font-bold text-emerald-300">
                        {L('مكتمل ومستلم ✓', 'Claimed ✓')}
                      </span>
                    ) : qualified ? (
                      <button
                        type="button"
                        disabled={!wsConnected}
                        onClick={async () => {
                          const res = await onlineClient.claimDailyEvent(ev.id);
                          if (res.ok) {
                            setDailyEvents(await onlineClient.fetchDailyStatus());
                            await onRefreshAccount();
                            showToast(L(`تم استلام المكافأة (+${res.rewardXp} XP)`, `Reward claimed (+${res.rewardXp} XP)`));
                          } else {
                            showToast(L('تعذر استلام المكافأة الآن', 'Could not claim reward yet'));
                          }
                        }}
                        className="cursor-pointer rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {L('استلام المكافأة', 'Claim Reward')}
                      </button>
                    ) : (
                      <span className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-300">
                        {L('قيد التحقق باللعب', 'Play to Verify')}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* BADGES, PROFILE & CHILD SAFETY */}
          {tab === 'safety' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-700/70 bg-slate-900/60 p-4 space-y-3">
                <div className="text-sm font-bold text-slate-100">{L('هوية المستكشف وحماية الأطفال', 'Explorer Profile & Child Safety')}</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={nameInput}
                    maxLength={20}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder={L('اسم العرض', 'Display Name')}
                    className="rounded border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                  />
                  <select
                    value={ageBracket}
                    disabled={Boolean(onlineAccount?.id)}
                    aria-label={L('الفئة العمرية', 'Age bracket')}
                    title={onlineAccount?.id ? L('الفئة العمرية مقفلة لحماية الأطفال', 'Age bracket is locked for child safety') : undefined}
                    onChange={(e) => setAgeBracket(e.target.value as 'child' | 'teen' | 'adult')}
                    className="rounded border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 disabled:opacity-60"
                  >
                    <option value="child">{L('طفل (حماية قصوى)', 'Child (Strict Safe Mode)')}</option>
                    <option value="teen">{L('شاب (وضع آمن)', 'Teen (Safe Mode)')}</option>
                    <option value="adult">{L('بالغ', 'Adult')}</option>
                  </select>
                  <button
                    type="button"
                    disabled={!wsConnected}
                    onClick={async () => {
                      await onUpdateAccount(nameInput, ageBracket);
                      showToast(L('تم تحديث الملف بنجاح!', 'Profile updated!'));
                    }}
                    className="cursor-pointer rounded bg-teal-500 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {L('حفظ الاسم', 'Save Name')}
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                  <span>
                    {L(
                      'الحماية مفعّلة: لا توجد دردشة نصية أو صوتية مفتوحة، لا يتم جمع بريد إلكتروني أو موقع جغرافي، والنتائج التنافسية تُراجع بالخادم.',
                      'Safe by default: no open text/voice chat, no email or GPS collected, server-validated competitive scoring.',
                    )}
                  </span>
                </div>
              </div>

              {/* Permanent Account (No Email/PII Required) */}
              <div className="rounded-xl border border-teal-500/30 bg-slate-900/60 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-bold text-teal-200">
                    {onlineAccount?.isPermanent
                      ? L(`حساب دائم محفوظ (@${onlineAccount.handle})`, `Permanent Account (@${onlineAccount.handle})`)
                      : L('حفظ الحساب الدائم (بدون بريد إلكتروني)', 'Save Permanent Account (No Email Required)')}
                  </div>
                  {onlineAccount?.id && (
                    <button
                      type="button"
                      onClick={async () => {
                        await onlineClient.logout();
                        await onRefreshAccount();
                        showToast(L('تم تسجيل الخروج بأمان', 'Signed out safely'));
                      }}
                      className="cursor-pointer rounded border border-slate-600 px-2.5 py-1 text-[10px] font-bold text-slate-200 hover:bg-slate-800"
                    >
                      {L('تسجيل خروج', 'Sign Out')}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={handleInput}
                    maxLength={24}
                    onChange={(e) => setHandleInput(e.target.value)}
                    placeholder={L('اسم مستخدم إنجليزي (3-24 حرفًا)', 'Username handle (3-24 chars)')}
                    className="rounded border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                  />
                  <input
                    type="password"
                    value={passwordInput}
                    maxLength={128}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder={L('كلمة مرور (8 أحرف على الأقل)', 'Password (min 8 chars)')}
                    className="rounded border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!wsConnected}
                    onClick={async () => {
                      const res = await onlineClient.registerPermanentAccount({
                        handle: handleInput,
                        password: passwordInput,
                        displayName: nameInput,
                        ageBracket,
                      });
                      if (res.ok) {
                        setPasswordInput('');
                        if (res.recoveryCode) setIssuedRecoveryCode(res.recoveryCode);
                        await onRefreshAccount();
                        showToast(L('تم حفظ الحساب الدائم! احتفظ برمز الاستعادة', 'Saved! Save your recovery code'));
                      } else {
                        showToast(L('تأكد من اسم المستخدم وكلمة مرور قوية (8+ أحرف)', `Error: ${res.error || 'failed'}`));
                      }
                    }}
                    className="cursor-pointer rounded bg-teal-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {L('حفظ / ترقية الحساب', 'Save / Upgrade')}
                  </button>
                  <button
                    type="button"
                    disabled={!wsConnected}
                    onClick={async () => {
                      const res = await onlineClient.loginPermanentAccount(handleInput, passwordInput);
                      if (res.ok) {
                        setPasswordInput('');
                        await onRefreshAccount();
                        showToast(L('تم تسجيل الدخول واستعادة تقدمك!', 'Signed in & progress restored!'));
                      } else {
                        showToast(L('بيانات الدخول غير صحيحة', 'Invalid credentials'));
                      }
                    }}
                    className="cursor-pointer rounded border border-teal-400/50 bg-teal-500/15 px-3 py-1.5 text-xs font-bold text-teal-200 hover:bg-teal-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {L('دخول لحساب محفوظ', 'Sign In')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRecoverForm((v) => !v)}
                    className="cursor-pointer rounded border border-slate-600 px-2.5 py-1.5 text-[11px] font-bold text-slate-300 hover:bg-slate-800"
                  >
                    {L('نسيت كلمة المرور؟', 'Forgot password?')}
                  </button>
                </div>
                {issuedRecoveryCode && (
                  <div className="rounded-lg border border-amber-400/50 bg-amber-500/10 p-2.5 text-[11px] text-amber-100">
                    <div className="font-bold">{L('رمز الاستعادة لمرة واحدة (احفظه بأمان — لن يظهر مرة أخرى):', 'One-time recovery code (save safely — shown once):')}</div>
                    <div className="mt-1 select-all font-mono text-sm font-extrabold tracking-wider text-amber-200">{issuedRecoveryCode}</div>
                  </div>
                )}
                {showRecoverForm && (
                  <div className="space-y-2 rounded-lg border border-slate-700 bg-slate-950/70 p-3">
                    <div className="text-[11px] font-bold text-slate-200">{L('استعادة الحساب برمز الاستعادة', 'Recover with one-time code')}</div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={recoveryCodeInput}
                        maxLength={24}
                        onChange={(e) => setRecoveryCodeInput(e.target.value)}
                        placeholder="RTQ-XXXX-XXXX-XXXX"
                        className="rounded border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-100"
                      />
                      <button
                        type="button"
                        disabled={!wsConnected}
                        onClick={async () => {
                          const res = await onlineClient.recoverPermanentAccount({
                            handle: handleInput,
                            recoveryCode: recoveryCodeInput,
                            newPassword: passwordInput,
                          });
                          if (res.ok) {
                            setRecoveryCodeInput('');
                            setPasswordInput('');
                            setShowRecoverForm(false);
                            if (res.recoveryCode) setIssuedRecoveryCode(res.recoveryCode);
                            await onRefreshAccount();
                            showToast(L('تمت استعادة الحساب وتجديد الرمز!', 'Account recovered & code rotated!'));
                          } else {
                            showToast(L('تحقق من الاسم ورمز الاستعادة وكلمة المرور الجديدة', `Recovery failed (${res.error || 'error'})`));
                          }
                        }}
                        className="cursor-pointer rounded bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {L('تغيير كلمة المرور الآن', 'Reset Password')}
                      </button>
                    </div>
                  </div>
                )}
                {(onlineAccount?.moderationFlagged || (onlineAccount?.chatMutedUntil && onlineAccount.chatMutedUntil > Date.now())) && (
                  <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-950/30 p-3">
                    <div className="text-xs font-bold text-amber-200">
                      {L('تم تقييد التفاعل مؤقتًا للمراجعة — يمكنك الاعتراض وطلب مراجعة بشرية', 'Temporary restriction active — request a human review')}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={appealReason}
                        maxLength={240}
                        onChange={(e) => setAppealReason(e.target.value)}
                        placeholder={L('اشرح سبب اعتراضك باختصار', 'Briefly explain your appeal')}
                        className="min-w-[180px] flex-1 rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
                      />
                      <button
                        type="button"
                        disabled={!wsConnected}
                        onClick={async () => {
                          const res = await onlineClient.submitSafetyAppeal(appealReason);
                          if (res.ok) {
                            setAppealReason('');
                            setMyAppeals(await onlineClient.fetchMyAppeals());
                            showToast(L('تم إرسال طلب الاعتراض للمراجعة', 'Appeal submitted for review'));
                          } else {
                            showToast(L('تعذر إرسال الاعتراض', `Appeal error (${res.error || 'failed'})`));
                          }
                        }}
                        className="cursor-pointer rounded border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-100 hover:bg-amber-500/30 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {L('إرسال اعتراض', 'Submit Appeal')}
                      </button>
                    </div>
                  </div>
                )}
                {myAppeals.length > 0 && (
                  <div className="space-y-1 text-[11px] text-slate-300">
                    {myAppeals.map((a) => (
                      <div key={a.id} className="flex items-center justify-between rounded border border-slate-800 bg-slate-950/60 px-2.5 py-1">
                        <span>{L('اعتراض مراجعة', 'Appeal')}</span>
                        <span className="font-bold text-amber-300">{a.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Detailed Safety Report Form & Status */}
              <div className="rounded-xl border border-rose-500/30 bg-slate-900/60 p-4 space-y-2.5">
                <div className="text-sm font-bold text-rose-200">{L('إرسال بلاغ أمان للمراجعة', 'Submit Safety Report')}</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    value={reportCategory}
                    aria-label={L('فئة البلاغ', 'Report category')}
                    onChange={(e) => setReportCategory(e.target.value as typeof reportCategory)}
                    className="rounded border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                  >
                    <option value="unsafe_behavior">{L('سلوك غير آمن', 'Unsafe behavior')}</option>
                    <option value="harassment">{L('مضايقة أو إساءة', 'Harassment')}</option>
                    <option value="inappropriate_name">{L('اسم غير لائق', 'Inappropriate name')}</option>
                    <option value="cheating">{L('غش أو تلاعب', 'Cheating')}</option>
                    <option value="privacy">{L('مشاركة بيانات خاصة', 'Privacy / PII')}</option>
                    <option value="other">{L('أخرى', 'Other')}</option>
                  </select>
                  <input
                    type="text"
                    value={reportTargetId}
                    maxLength={16}
                    onChange={(e) => setReportTargetId(e.target.value)}
                    placeholder={L('معرّف اللاعب (اختياري EX-...)', 'Target ID (optional EX-...)')}
                    className="rounded border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={reportReason}
                    maxLength={240}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder={L('اكتب تفاصيل البلاغ (5 أحرف على الأقل)', 'Describe the issue (min 5 chars)')}
                    className="min-w-[200px] flex-1 rounded border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={!wsConnected}
                    onClick={async () => {
                      const res = await onlineClient.submitSafetyReport({
                        category: reportCategory,
                        reason: reportReason,
                        targetId: reportTargetId.trim() || undefined,
                        roomCode: activeRoom?.code,
                      });
                      if (res.ok) {
                        setReportReason('');
                        setReportTargetId('');
                        setMyReports(await onlineClient.fetchMyReports());
                        showToast(L('تم تسجيل البلاغ للمراجعة', 'Safety report logged'));
                      } else {
                        showToast(L('تعذر إرسال البلاغ (تحقق من التفاصيل أو انتظر قليلًا)', `Could not submit (${res.error || 'error'})`));
                      }
                    }}
                    className="cursor-pointer rounded border border-rose-400/40 bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-100 hover:bg-rose-500/30 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {L('إرسال البلاغ', 'Send Report')}
                  </button>
                </div>
                {myReports.length > 0 && (
                  <div className="space-y-1 pt-1">
                    {myReports.slice(0, 5).map((r) => (
                      <div key={r.id} className="flex items-center justify-between rounded bg-slate-950/60 px-2.5 py-1 text-[10px] text-slate-300">
                        <span>{r.category}</span>
                        <span className="font-mono-num font-bold text-amber-300">{r.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-2 text-xs font-bold text-slate-200">{L('الأوسمة والإنجازات', 'Badges & Achievements')}</div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {Object.entries(BADGE_META).map(([id, meta]) => {
                    const earned = profile.badges.includes(id);
                    return (
                      <div
                        key={id}
                        className={`rounded-lg border p-2.5 text-xs ${
                          earned ? 'border-amber-400/60 bg-amber-500/15 text-amber-200' : 'border-slate-700/60 bg-slate-900/40 text-slate-500'
                        }`}
                      >
                        <div className="font-bold">{earned ? '🏅 ' : '🔒 '}{L(meta.ar, meta.en)}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-sky-400/30 bg-sky-500/10 p-3 text-[11px] leading-relaxed text-sky-100">
                {L(
                  'الشفافية التقنية: تعمل الغرف المباشرة والتصنيفات والبطولات الآن عبر خادم Node.js + WebSocket حقيقي داخل هذه الاستضافة دون خدمات مدفوعة. للمزامنة العالمية الدائمة بين المناطق وتطبيق خادم رتقاء الرسمي أو Firebase، راجع docs/INTEGRATION.md.',
                  'Infrastructure transparency: Live rooms, rankings, and tournaments run on a real self-hosted Node.js + WebSocket server with zero paid services. For durable multi-region global sync via Rtiqa Ktor backend or Firebase, see docs/INTEGRATION.md.',
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
