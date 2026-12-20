using System;
using System.Threading;
using System.Threading.Tasks;

namespace Rtiqa.World.Core
{
    // Integration boundary. Do not put account tokens or authoritative results in practice snapshots.
    public sealed class AccountIdentity
    {
        public string UserId { get; }
        public AccountIdentity(string userId)
        {
            if (string.IsNullOrWhiteSpace(userId)) throw new ArgumentException("Account ID required", nameof(userId));
            UserId = userId;
        }
    }

    public interface IRtiqaAccountService
    {
        Task<AccountIdentity> GetAuthenticatedAccountAsync(CancellationToken cancellationToken);
    }

    public interface IAccountProfileTransport
    {
        Task<string> GetUserIdAsync(string relativePath, CancellationToken cancellationToken);
    }

    // Reuses the existing authenticated Rtiqa profile route. Transport and tokens
    // are supplied by the future approved account integration, never by a practice save.
    public sealed class RtiqaAccountService : IRtiqaAccountService
    {
        private readonly IAccountProfileTransport transport;
        public RtiqaAccountService(IAccountProfileTransport transport)
        {
            this.transport = transport ?? throw new ArgumentNullException(nameof(transport));
        }

        public async Task<AccountIdentity> GetAuthenticatedAccountAsync(CancellationToken cancellationToken)
        {
            cancellationToken.ThrowIfCancellationRequested();
            string id = await transport.GetUserIdAsync(ServiceRoutes.Account, cancellationToken);
            cancellationToken.ThrowIfCancellationRequested();
            if (!Guid.TryParse(id, out var parsed) || parsed == Guid.Empty)
                throw new InvalidOperationException("The account service returned an invalid account identifier.");
            return new AccountIdentity(parsed.ToString("D"));
        }
    }

    public interface IVerifiedAdventureService
    {
        // A server-issued session, not a result created from the local XP counter.
        Task<string> BeginSessionAsync(string missionId, CancellationToken cancellationToken);
    }

    public static class ServiceRoutes
    {
        public const string Account = "/api/v1/auth/me";
        public const string ExistingGameRecords = "/api/v1/games/records";
        public const string ExistingGameSync = "/api/v1/games/records/sync";
        public const string Tournaments = "/api/v1/tournaments";
        // No adventure score submission URL is assumed or enabled by this client.
    }
}
