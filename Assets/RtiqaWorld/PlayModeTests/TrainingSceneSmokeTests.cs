using System.Collections;
using NUnit.Framework;
using Rtiqa.World.Runtime;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Rtiqa.World.Tests
{
    public sealed class TrainingSceneSmokeTests
    {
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
            Application.targetFrameRate=previousRate;
        }
    }
}
