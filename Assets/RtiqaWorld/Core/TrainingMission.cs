using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;

namespace Rtiqa.World.Core
{
    public readonly struct WorldPoint
    {
        public readonly float X, Z;
        public WorldPoint(float x, float z) { X = x; Z = z; }
        public bool IsValid => !(float.IsNaN(X) || float.IsNaN(Z) || float.IsInfinity(X) || float.IsInfinity(Z));
        public float DistanceSquared(WorldPoint other)
        {
            float dx = X - other.X, dz = Z - other.Z;
            return dx * dx + dz * dz;
        }
    }

    public sealed class ItemDefinition
    {
        public string Id { get; }
        public WorldPoint Position { get; }
        public ItemDefinition(string id, WorldPoint position) { Id = id; Position = position; }
    }

    public static class TrainingCatalog
    {
        public const string RegionId = "training-city";
        public const string MissionId = "restore-lights";
        public const string CorrectAnswerId = "closed-circuit";
        public const float Boundary = 19f;
        public const float PickupRadius = 1.8f;
        public const float StationRadius = 2.8f;
        public static readonly WorldPoint Start = new WorldPoint(0, 12);
        public static readonly WorldPoint Station = new WorldPoint(0, -12);
        public static readonly ReadOnlyCollection<ItemDefinition> Items = Array.AsReadOnly(new[]
        {
            new ItemDefinition("notebook", new WorldPoint(-7, 6)),
            new ItemDefinition("pencil", new WorldPoint(7, 5)),
            new ItemDefinition("battery", new WorldPoint(-7, -5)),
            new ItemDefinition("wire", new WorldPoint(7, -7))
        });

        public static bool IsInside(WorldPoint point) => point.IsValid && Math.Abs(point.X) <= Boundary && Math.Abs(point.Z) <= Boundary;
        public static ItemDefinition Find(string id)
        {
            foreach (var item in Items) if (item.Id == id) return item;
            return null;
        }
    }

    [Serializable]
    public sealed class PracticeSnapshot
    {
        public int version = 1;
        public string regionId = TrainingCatalog.RegionId;
        public string missionId = TrainingCatalog.MissionId;
        public float x = TrainingCatalog.Start.X;
        public float z = TrainingCatalog.Start.Z;
        public string[] inventory = Array.Empty<string>();
        public bool complete;
    }

    public sealed class TrainingMission
    {
        private readonly HashSet<string> inventory = new HashSet<string>(StringComparer.Ordinal);
        public WorldPoint Position { get; private set; } = TrainingCatalog.Start;
        public bool Complete { get; private set; }
        public int InventoryCount => inventory.Count;
        public int PracticeXp => inventory.Count * 25 + (Complete ? 100 : 0);
        public bool HasItem(string id) => inventory.Contains(id);
        public bool CanSolve => !Complete && inventory.Count == TrainingCatalog.Items.Count
            && Position.DistanceSquared(TrainingCatalog.Station) <= TrainingCatalog.StationRadius * TrainingCatalog.StationRadius;

        public bool SetPosition(WorldPoint point)
        {
            if (!TrainingCatalog.IsInside(point)) return false;
            Position = point;
            return true;
        }

        public bool TryCollect(string id)
        {
            var item = TrainingCatalog.Find(id);
            if (Complete || item == null || HasItem(id) || Position.DistanceSquared(item.Position) > TrainingCatalog.PickupRadius * TrainingCatalog.PickupRadius) return false;
            return inventory.Add(id);
        }

        public bool TrySolve(string answerId)
        {
            if (!CanSolve || answerId != TrainingCatalog.CorrectAnswerId) return false;
            Complete = true;
            return true;
        }

        public PracticeSnapshot Snapshot()
        {
            var ordered = new List<string>();
            foreach (var item in TrainingCatalog.Items) if (HasItem(item.Id)) ordered.Add(item.Id);
            return new PracticeSnapshot { x = Position.X, z = Position.Z, inventory = ordered.ToArray(), complete = Complete };
        }

        public static TrainingMission Restore(PracticeSnapshot snapshot)
        {
            var fresh = new TrainingMission();
            if (snapshot == null || snapshot.version != 1 || snapshot.regionId != TrainingCatalog.RegionId ||
                snapshot.missionId != TrainingCatalog.MissionId || snapshot.inventory == null ||
                snapshot.inventory.Length > TrainingCatalog.Items.Count ||
                !TrainingCatalog.IsInside(new WorldPoint(snapshot.x, snapshot.z))) return fresh;
            foreach (string id in snapshot.inventory)
                if (TrainingCatalog.Find(id) == null || !fresh.inventory.Add(id)) return new TrainingMission();
            fresh.Position = new WorldPoint(snapshot.x, snapshot.z);
            fresh.Complete = snapshot.complete && fresh.inventory.Count == TrainingCatalog.Items.Count;
            return fresh;
        }
    }
}
