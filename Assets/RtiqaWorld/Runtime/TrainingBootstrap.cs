using Rtiqa.World.Core;
using UnityEngine;

namespace Rtiqa.World.Runtime
{
    public sealed class TrainingBootstrap : MonoBehaviour
    {
        private TrainingMission mission;
        private TrainingWorldView world;
        private PlayerMovement player;
        private TrainingHud hud;
        private float nextSave;
        private bool dirty;
        private bool initialized;
        private void Start()
        {
            Application.targetFrameRate=30;
            mission=PracticeStore.Load();
            world=new GameObject("Training world").AddComponent<TrainingWorldView>();
            world.transform.SetParent(transform);
            player=world.Build();player.Teleport(mission.Position);
            hud=new GameObject("Adventure interface",typeof(RectTransform)).AddComponent<TrainingHud>();
            hud.transform.SetParent(transform);
            hud.Initialize(Answer,Restart);
            Refresh();initialized=true;
        }
        private void Update()
        {
            if(!initialized)return;
            Vector2 input=hud.Direction;
            if(!hud.Paused && Application.isFocused)
            {
                var before=mission.Position;
                var position=player.Tick(input,Time.deltaTime);
                if(mission.SetPosition(position) && before.DistanceSquared(position)>.000001f)dirty=true;
                bool collected=false;
                foreach(var item in TrainingCatalog.Items) collected|=mission.TryCollect(item.Id);
                if(collected){Refresh();Save();}
                else hud.UpdateInteraction();
                if(Input.GetKeyDown(KeyCode.E))hud.OpenChallenge();
            }
            if(dirty && Time.unscaledTime>=nextSave)Save();
        }
        private void Answer(string id)
        {
            if(!mission.TrySolve(id)){hud.WrongAnswer();return;}
            Refresh();Save();hud.CloseModal();
        }
        private void Restart()
        {
            mission=new TrainingMission();player.Teleport(mission.Position);
            Refresh();Save();
        }
        private void Refresh(){world.Refresh(mission);hud.Refresh(mission);}
        private void Save(){if(mission==null)return;dirty=!PracticeStore.Save(mission);nextSave=Time.unscaledTime+(dirty?10f:2f);}
        private void OnApplicationPause(bool paused){if(paused && initialized){hud.ClearInput();Save();}}
        private void OnApplicationFocus(bool focus){if(!focus && initialized)hud.ClearInput();}
        private void OnApplicationQuit(){if(initialized)Save();}
    }
}
