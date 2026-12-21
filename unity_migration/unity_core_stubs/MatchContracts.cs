// Reference C# service and match contracts for Rtiqa.World.Core.
// Keeps domain strictly decoupled from UnityEngine, persistence, auth tokens, and network transport.
// Local practice profiles are UNTRUSTED by design (see docs/ARCHITECTURE.md & docs/INTEGRATION.md).
// UNVERIFIED locally (no .NET SDK / Unity 6.3 LTS Editor in web sandbox).

using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

namespace Rtiqa.World.Core
{
    public sealed class VerifiedAccountIdentity
    {
        public string AccountId { get; set; } = string.Empty;
        public string DisplayName { get; set; } = string.Empty;
        public bool AgeVerifiedForOnlinePlay { get; set; }
    }

    public sealed class LocalPracticeProfile
    {
        public int Version { get; set; } = 2;
        public bool IsPracticeOnlyUntrusted { get; } = true;
        public int PracticeXp { get; set; }
        public int Level { get; set; } = 1;
        public int Coins { get; set; } = 120;
        public int Gems { get; set; } = 10;
        public int MatchesPlayed { get; set; }
        public int Wins { get; set; }
        public int DuelsWon { get; set; }
        public int Rescues { get; set; }
        public int GearCaptured { get; set; }
        public List<string> Badges { get; set; } = new List<string>();
        public ExplorerAppearance Appearance { get; set; } = new ExplorerAppearance();
        public bool Arabic { get; set; } = true;
        public GraphicsQualityTier Graphics { get; set; } = GraphicsQualityTier.Medium;
        public float CameraSensitivity { get; set; } = 1.0f;
        public float TouchScale { get; set; } = 1.0f;
        public float TouchOpacity { get; set; } = 0.85f;
    }

    public sealed class MatchSummaryRecord
    {
        public string SessionId { get; set; } = string.Empty;
        public string IdempotencyKey { get; set; } = string.Empty;
        public bool IsPracticeOnly { get; set; } = true;
        public MatchMode Mode { get; set; }
        public MapId Map { get; set; }
        public bool Victory { get; set; }
        public int Placement { get; set; }
        public int TotalTeams { get; set; }
        public int DuelsWon { get; set; }
        public int GearCaptured { get; set; }
        public int Rescues { get; set; }
        public int CountersTriggered { get; set; }
        public int Deflects { get; set; }
        public int KnowledgePoints { get; set; }
        public float DistanceMeters { get; set; }
    }

    public sealed class PlayerCommandInput
    {
        public uint Tick { get; set; }
        public float MoveX { get; set; }
        public float MoveZ { get; set; }
        public float LookYaw { get; set; }
        public bool JumpPressed { get; set; }
        public bool SprintHeld { get; set; }
        public bool CrouchHeld { get; set; }
        public int AbilitySlotPressed { get; set; } // 0=none, 1..4
        public bool SwitchResonancePressed { get; set; }
        public bool EurekaPulsePressed { get; set; }
        public bool InteractPressed { get; set; }
    }

    /// <summary>
    /// Adapter for existing GET /api/v1/auth/me contract.
    /// Never store bearer tokens in PlayerPrefs or logs.
    /// </summary>
    public interface IAccountService
    {
        Task<VerifiedAccountIdentity?> GetCurrentAccountAsync(CancellationToken cancellationToken);
    }

    /// <summary>
    /// Adapter for existing POST /api/v1/games/records/sync contract.
    /// Must only submit server-validated competitive sessions, never local practice XP.
    /// </summary>
    public interface IRecordsSyncService
    {
        Task<bool> SubmitVerifiedSessionAsync(MatchSummaryRecord summary, CancellationToken cancellationToken);
    }

    /// <summary>
    /// Bounded local persistence for offline practice and client UI preferences only.
    /// </summary>
    public interface IPracticeProfileStore
    {
        LocalPracticeProfile Load();
        bool Save(LocalPracticeProfile profile);
    }

    /// <summary>
    /// Transport-agnostic match simulation boundary shared by Dedicated Server and Offline Bot Runner.
    /// </summary>
    public interface IMatchTransport
    {
        bool IsConnected { get; }
        bool IsServerAuthoritative { get; }
        void SendInput(PlayerCommandInput input);
        void SendTeamPing(float x, float y, float z, string kind);
        void SubmitChallengeSolution(ChallengeKind kind, string payloadJson);
    }
}
