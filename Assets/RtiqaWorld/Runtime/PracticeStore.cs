using System;
using Rtiqa.World.Core;
using UnityEngine;

namespace Rtiqa.World.Runtime
{
    public static class PracticeStore
    {
        private const string Key = "rtiqa-world.practice.v1";
        private const int MaxBytes = 4096;
        public static TrainingMission Load()
        {
            try
            {
                string raw = PlayerPrefs.GetString(Key, "");
                if (raw.Length == 0 || raw.Length > MaxBytes) return new TrainingMission();
                return TrainingMission.Restore(JsonUtility.FromJson<PracticeSnapshot>(raw));
            }
            catch (Exception e) when (e is ArgumentException || e is UnityException)
            {
                return new TrainingMission();
            }
        }
        public static void Save(TrainingMission mission)
        {
            try
            {
                PlayerPrefs.SetString(Key, JsonUtility.ToJson(mission.Snapshot()));
                PlayerPrefs.Save();
            }
            catch (UnityException) { Debug.LogWarning("Practice progress could not be saved."); }
        }
    }
}
