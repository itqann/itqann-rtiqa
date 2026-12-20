using NUnit.Framework;
using Rtiqa.World.Core;

namespace Rtiqa.World.Tests
{
    public sealed class TrainingMissionTests
    {
        [Test]
        public void CollectAndSolveRequiresProximityAndAllItems()
        {
            var mission=new TrainingMission();
            Assert.That(mission.TryCollect("notebook"),Is.False);
            Assert.That(mission.TrySolve(TrainingCatalog.CorrectAnswerId),Is.False);
            foreach(var item in TrainingCatalog.Items)
            {
                Assert.That(mission.SetPosition(item.Position),Is.True);
                Assert.That(mission.TryCollect(item.Id),Is.True);
                Assert.That(mission.TryCollect(item.Id),Is.False);
            }
            Assert.That(mission.PracticeXp,Is.EqualTo(100));
            mission.SetPosition(TrainingCatalog.Station);
            Assert.That(mission.TrySolve("open-circuit"),Is.False);
            Assert.That(mission.TrySolve(TrainingCatalog.CorrectAnswerId),Is.True);
            Assert.That(mission.TrySolve(TrainingCatalog.CorrectAnswerId),Is.False);
            Assert.That(mission.PracticeXp,Is.EqualTo(200));
        }
        [Test]
        public void UnknownSaveItemsAndInvalidPositionResetProgress()
        {
            Assert.That(TrainingMission.Restore(new PracticeSnapshot { inventory=new[]{"fake"} }).InventoryCount,Is.Zero);
            Assert.That(TrainingMission.Restore(new PracticeSnapshot { x=float.NaN }).Position.X,Is.EqualTo(TrainingCatalog.Start.X));
        }
        [Test]
        public void CompletionWithMissingItemsIsRejected()
        {
            var mission=TrainingMission.Restore(new PracticeSnapshot { inventory=new[]{"pencil"},complete=true });
            Assert.That(mission.Complete,Is.False);
            Assert.That(mission.PracticeXp,Is.EqualTo(25));
        }
    }
}
