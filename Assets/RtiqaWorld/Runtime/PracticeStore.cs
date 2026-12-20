using System;
using System.Text;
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
                return Decode(raw);
            }
            catch (Exception e) when (e is ArgumentException || e is UnityException || e is PlayerPrefsException)
            {
                return new TrainingMission();
            }
        }
        // Use invalid sentinels to distinguish a missing field from a valid zero/default.
        public static TrainingMission Decode(string raw)
        {
            if (string.IsNullOrEmpty(raw) || Encoding.UTF8.GetByteCount(raw) > MaxBytes)
                return new TrainingMission();
            try
            {
                var snapshot = new PracticeSnapshot
                {
                    version = 0, regionId = null, missionId = null,
                    x = float.NaN, z = float.NaN, inventory = null
                };
                JsonUtility.FromJsonOverwrite(raw, snapshot);
                return TrainingMission.Restore(snapshot);
            }
            catch (ArgumentException) { return new TrainingMission(); }
        }

        public static bool Save(TrainingMission mission)
        {
            try
            {
                PlayerPrefs.SetString(Key, JsonUtility.ToJson(mission.Snapshot()));
                PlayerPrefs.Save();
                return true;
            }
            catch (Exception e) when (e is UnityException || e is PlayerPrefsException)
            {
                Debug.LogWarning("Practice progress could not be saved.");
                return false;
            }
        }
    }
}
