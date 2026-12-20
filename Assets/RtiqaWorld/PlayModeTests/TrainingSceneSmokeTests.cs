using System.Collections;
using NUnit.Framework;
using Rtiqa.World.Runtime;
using Rtiqa.World.Core;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Rtiqa.World.Tests
{
    public sealed class TrainingSceneSmokeTests
    {
        [Test]
        public void PracticeSaveRejectsIncompleteAndOversizedPayloads()
        {
            Assert.That(PracticeStore.Decode("{\"inventory\":[\"wire\"]}").InventoryCount,Is.Zero);
            Assert.That(PracticeStore.Decode(new string('ا',3000)).InventoryCount,Is.Zero);
            var mission = new TrainingMission();
            mission.SetPosition(TrainingCatalog.Items[0].Position);
            Assert.That(mission.TryCollect("notebook"),Is.True);
            var restored = PracticeStore.Decode(JsonUtility.ToJson(mission.Snapshot()));
            Assert.That(restored.HasItem("notebook"),Is.True);
            Assert.That(restored.Position.X,Is.EqualTo(mission.Position.X));
        }

        [UnityTest]
        public IEnumerator TrainingSceneCreatesWorldPlayerCameraAndHud()
        {
            int previousRate=Application.targetFrameRate;
            yield return SceneManager.LoadSceneAsync("TrainingCity");
            yield return null;
            yield return null;
            Assert.That(Object.FindFirstObjectByType<TrainingBootstrap>(),Is.Not.Null);
            Assert.That(Object.FindFirstObjectByType<TrainingWorldView>(),Is.Not.Null);
            var player=Object.FindFirstObjectByType<PlayerMovement>();
            Assert.That(player,Is.Not.Null);
            Assert.That(player.GetComponent<CharacterController>(),Is.Not.Null);
            Assert.That(Camera.main,Is.Not.Null);
            Assert.That(Object.FindFirstObjectByType<TrainingHud>(),Is.Not.Null);
            Assert.That(Camera.main.GetComponent<AudioListener>(),Is.Not.Null);
            Assert.That(Resources.Load<Material>("RtiqaWorld/WorldLit"),Is.Not.Null);
            player.Teleport(TrainingCatalog.Start);
            var moved = player.Tick(Vector2.up,.05f);
            Assert.That(moved.Z,Is.LessThan(TrainingCatalog.Start.Z));
            player.Teleport(new WorldPoint(0,-TrainingCatalog.Boundary));
            var bounded = player.Tick(Vector2.up,.05f);
            Assert.That(TrainingCatalog.IsInside(bounded),Is.True);
            Application.targetFrameRate=previousRate;
        }
    }
}
