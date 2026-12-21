// Reference C# domain models for Rtiqa.World.Core.
// Pure .NET Standard 2.1 — zero UnityEngine or transport dependencies.
// UNVERIFIED locally (no .NET SDK / Unity 6.3 LTS Editor in web sandbox).

using System;
using System.Collections.Generic;

namespace Rtiqa.World.Core
{
    public enum Rarity
    {
        Common = 0,
        Rare = 1,
        Epic = 2,
        Legendary = 3
    }

    public enum ItemKind
    {
        Backpack,
        Tool,
        Optic,
        Device,
        Instrument,
        Consumable
    }

    public enum MapId
    {
        Metropolis,
        Island
    }

    public enum WeatherKind
    {
        Clear,
        Rain,
        Breeze,
        Fog
    }

    public enum ResonanceElement
    {
        Physics,
        Optics,
        Energy
    }

    public enum ChallengeKind
    {
        Bridge,
        Optics,
        Water,
        Energy,
        Triangulation
    }

    public enum GraphicsQualityTier
    {
        Low,
        Medium,
        High,
        Ultra
    }

    public enum MatchMode
    {
        Solo,
        Duo,
        Squad,
        Explore
    }

    public enum MatchPhase
    {
        Lobby,
        Airship,
        Skydiving,
        Playing,
        Ended
    }

    public enum ExplorerStatus
    {
        Alive,
        Downed,
        Eliminated
    }

    public enum AiGoal
    {
        Loot,
        Zone,
        Engage,
        Revive,
        Recall,
        Treasure,
        Cover
    }

    public enum VehicleKind
    {
        Shuttle,
        EcoCar,
        Bike,
        Boat
    }

    public sealed class StatBonus
    {
        public int Speed { get; set; }
        public int ScanRange { get; set; }
        public int KnowledgePower { get; set; }
        public int BagCapacity { get; set; }
        public int FocusBonus { get; set; }
    }

    public sealed class CatalogItemDefinition
    {
        public string Id { get; set; } = string.Empty;
        public ItemKind Kind { get; set; }
        public Rarity Rarity { get; set; }
        public string NameAr { get; set; } = string.Empty;
        public string NameEn { get; set; } = string.Empty;
        public string DescAr { get; set; } = string.Empty;
        public string DescEn { get; set; } = string.Empty;
        public string ColorHex { get; set; } = "#94A3B8";
        public StatBonus BaseStats { get; set; } = new StatBonus();
        public int UpgradeCostBase { get; set; }
        public string? CraftIntoId { get; set; }
    }

    public sealed class OwnedItemState
    {
        public string Uid { get; set; } = string.Empty;
        public string ItemId { get; set; } = string.Empty;
        public int Level { get; set; } = 1; // 1..5
    }

    public sealed class ExplorerAppearance
    {
        public string SkinColorHex { get; set; } = "#c98a60";
        public string HairColorHex { get; set; } = "#252a30";
        public string JacketColorHex { get; set; } = "#1f6f7e";
        public string PantsColorHex { get; set; } = "#283847";
        public string HeadwearId { get; set; } = "cap";
        public string EyewearId { get; set; } = "none";
    }

    public static class ResonanceRules
    {
        public const float CounterMultiplier = 1.6f;
        public const float OverchargeMultiplier = 1.45f;

        public static ResonanceElement GetStrongAgainst(ResonanceElement element)
        {
            switch (element)
            {
                case ResonanceElement.Physics: return ResonanceElement.Optics;
                case ResonanceElement.Optics: return ResonanceElement.Energy;
                case ResonanceElement.Energy: return ResonanceElement.Physics;
                default: return ResonanceElement.Optics;
            }
        }

        public static float GetMatchupMultiplier(ResonanceElement attacker, ResonanceElement defender)
        {
            return GetStrongAgainst(attacker) == defender ? CounterMultiplier : 1.0f;
        }
    }

    public static class ProgressionRules
    {
        public const int MaxItemLevel = 5;
        public const double LevelScaleStep = 0.22;
        public const double UpgradeCostGrowth = 1.45;
        public const int BaseScanRangeMeters = 28;
        public const int MaxScanRangeMeters = 95;
        public const int MaxSpeedBonusPercent = 60;
        public const int BaseKnowledgePower = 10;

        public static int ComputeUpgradeCost(int upgradeCostBase, int currentLevel)
        {
            int exponent = Math.Max(0, currentLevel - 1);
            return (int)Math.Round(upgradeCostBase * Math.Pow(UpgradeCostGrowth, exponent));
        }

        public static StatBonus ScaleStats(CatalogItemDefinition item, int level)
        {
            int clamped = Math.Max(1, Math.Min(MaxItemLevel, level));
            double mult = 1.0 + (clamped - 1) * LevelScaleStep;
            return new StatBonus
            {
                Speed = (int)Math.Round(item.BaseStats.Speed * mult),
                ScanRange = (int)Math.Round(item.BaseStats.ScanRange * mult),
                KnowledgePower = (int)Math.Round(item.BaseStats.KnowledgePower * mult),
                BagCapacity = item.BaseStats.BagCapacity + (item.Kind == ItemKind.Backpack ? (clamped - 1) / 2 : 0),
                FocusBonus = (int)Math.Round(item.BaseStats.FocusBonus * mult)
            };
        }

        public static (int Level, int IntoLevel, int NextLevelCost) ComputePracticeLevel(int practiceXp)
        {
            int safeXp = Math.Max(0, practiceXp);
            int level = (int)Math.Floor(Math.Sqrt(safeXp / 120.0)) + 1;
            int currentFloor = (level - 1) * (level - 1) * 120;
            int nextFloor = level * level * 120;
            return (level, safeXp - currentFloor, nextFloor - currentFloor);
        }
    }

    public sealed class MatchConstants
    {
        public const int MaxTeamRecalls = 2;
        public const float AirshipHeightMeters = 48f;
        public const int WorldHalfSizeMeters = 76;
        public const int ProfileMaxBytes = 8192;
    }

    public sealed class ReferenceCatalogRoot
    {
        public int SchemaVersion { get; set; }
        public int WorldHalfSize { get; set; }
        public List<CatalogItemDefinition> Backpacks { get; set; } = new List<CatalogItemDefinition>();
        public List<CatalogItemDefinition> Tools { get; set; } = new List<CatalogItemDefinition>();
    }
}
