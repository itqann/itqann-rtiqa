using System.Collections.Generic;
using Rtiqa.World.Core;
using UnityEngine;
using UnityEngine.Rendering;

namespace Rtiqa.World.Runtime
{
    public sealed class TrainingWorldView : MonoBehaviour
    {
        private readonly Dictionary<Color, Material> palette = new Dictionary<Color, Material>();
        private readonly Dictionary<string, GameObject> pickups = new Dictionary<string, GameObject>();
        private readonly List<Renderer> windows = new List<Renderer>();
        private Material template;
        private Material brightWindow;
        private Material darkWindow;
        private Renderer stationLamp;
        private bool lastComplete;
        private bool rendered;

        public PlayerMovement Build()
        {
            template = Resources.Load<Material>("RtiqaWorld/WorldLit");
            if (!template)
                throw new System.InvalidOperationException("WorldLit material missing. Run Rtiqa World > Prepare foundation in Unity.");
            RenderSettings.ambientMode = AmbientMode.Flat;
            RenderSettings.ambientLight = new Color(.55f, .61f, .64f);
            RenderSettings.fog = true;
            RenderSettings.fogColor = new Color(.64f, .76f, .83f);
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogStartDistance = 34;
            RenderSettings.fogEndDistance = 85;
            var sun = new GameObject("Sun").AddComponent<Light>();
            sun.transform.SetParent(transform);
            sun.type = LightType.Directional;
            sun.color = new Color(1f, .92f, .80f);
            sun.intensity = 1.15f;
            sun.shadows = LightShadows.Soft;
            sun.transform.rotation = Quaternion.Euler(48, -38, 0);

            Box("Ground", new Vector3(0, -.25f, 0), new Vector3(58, .5f, 58), new Color(.42f, .59f, .38f), transform, true);
            Box("Training field", new Vector3(0, -.02f, 0), new Vector3(40, .04f, 40), new Color(.54f, .65f, .42f), transform);
            Box("Main avenue", new Vector3(0, .015f, 0), new Vector3(3.6f, .03f, 39), new Color(.68f, .66f, .55f), transform);
            Box("Cross avenue", new Vector3(0, .02f, 0), new Vector3(39, .03f, 3.5f), new Color(.68f, .66f, .55f), transform);
            for (int i = -18; i <= 18; i += 3)
                Box("Lane", new Vector3(0, .045f, i), new Vector3(.12f, .025f, .55f), new Color(.95f, .9f, .72f), transform);
            for (int i = -24; i <= 24; i += 6)
            {
                Tree(-25, i); Tree(25, i); Tree(i, 25);
            }

            darkWindow = Shared(new Color(.18f, .27f, .31f));
            brightWindow = Shared(new Color(1f, .77f, .35f));
            brightWindow.EnableKeyword("_EMISSION");
            brightWindow.SetColor("_EmissionColor", new Color(1f, .55f, .16f) * .8f);
            for (int i = 0; i < 8; i++)
            {
                float x = -24 + i * 7, z = -30 - i % 2 * 3, height = 4 + i * 3 % 7;
                Box("Campus building", new Vector3(x, height / 2, z), new Vector3(5, height, 5), new Color(.48f + i % 2 * .18f, .58f, .60f), transform);
                Box("Roof", new Vector3(x, height + .12f, z), new Vector3(5.3f,.24f,5.3f), new Color(.25f,.39f,.41f), transform);
                for (float y = 1.1f; y < height-.3f; y += 1.35f)
                    for (int col = -1; col <= 1; col++)
                        windows.Add(Box("Window", new Vector3(x + col * 1.35f,y,z+2.52f), new Vector3(.7f,.65f,.05f), darkWindow.color, transform).GetComponent<Renderer>());
            }

            float stationZ = TrainingCatalog.Station.Z;
            Box("Station platform", new Vector3(0,.02f,stationZ), new Vector3(5,.04f,4.4f), new Color(.38f,.5f,.52f), transform);
            Box("Science console", new Vector3(0,.85f,stationZ-1.4f), new Vector3(2.7f,1.7f,.8f), new Color(.18f,.34f,.36f), transform, true);
            Box("Console screen", new Vector3(0,1.12f,stationZ-0.96f), new Vector3(2.25f,.7f,.07f), new Color(.37f,.75f,.62f), transform);
            stationLamp = Shape(PrimitiveType.Sphere,"Station light",new Vector3(0,2.04f,stationZ-1.4f),Vector3.one*.63f,darkWindow.color,transform).GetComponent<Renderer>();
            Box("Station marker", new Vector3(0,.055f,stationZ+.8f), new Vector3(2.2f,.025f,.13f), new Color(.3f,.88f,.69f), transform);
            foreach (var item in TrainingCatalog.Items) BuildPickup(item);

            var player = new GameObject("Explorer");
            player.transform.SetParent(transform);
            var motor = player.AddComponent<CharacterController>();
            motor.height = 1.8f; motor.radius = .34f; motor.center = new Vector3(0,.9f,0);
            motor.stepOffset = .3f; motor.slopeLimit = 45f; motor.minMoveDistance = 0;
            var model = new GameObject("Explorer appearance").transform; model.SetParent(player.transform,false);
            model.rotation = Quaternion.Euler(0,180,0);
            Box("Explorer jacket",new Vector3(0,1.03f,0),new Vector3(.64f,.85f,.42f),new Color(.15f,.45f,.53f),model);
            Shape(PrimitiveType.Sphere,"Head",new Vector3(0,1.68f,0),Vector3.one*.53f,new Color(.78f,.53f,.36f),model);
            Box("Backpack",new Vector3(0,1.05f,-.32f),new Vector3(.52f,.62f,.26f),new Color(.88f,.65f,.24f),model);
            for (int s = -1; s <= 1; s += 2)
            {
                Box("Leg", new Vector3(s*.18f,.35f,0),new Vector3(.24f,.7f,.29f),new Color(.21f,.30f,.39f),model);
                Box("Arm", new Vector3(s*.43f,1.02f,0),new Vector3(.20f,.64f,.24f),new Color(.78f,.53f,.36f),model);
            }
            var movement = player.AddComponent<PlayerMovement>(); movement.Initialize(motor,model);
            movement.Teleport(TrainingCatalog.Start);

            var cameraObject = new GameObject("Explorer camera");
            cameraObject.transform.SetParent(transform);
            var camera = cameraObject.AddComponent<Camera>(); camera.tag = "MainCamera";
            camera.fieldOfView=53; camera.nearClipPlane=.2f; camera.farClipPlane=100;
            camera.clearFlags=CameraClearFlags.SolidColor; camera.backgroundColor=RenderSettings.fogColor;
            cameraObject.AddComponent<AudioListener>();
            cameraObject.AddComponent<FollowCamera>().Initialize(player.transform);
            return movement;
        }

        private void BuildPickup(ItemDefinition item)
        {
            var group = new GameObject(item.Id);
            group.transform.SetParent(transform); group.transform.position = new Vector3(item.Position.X,.84f,item.Position.Z);
            var color = item.Id == "notebook" ? new Color(.25f,.78f,.66f) : item.Id == "pencil" ? new Color(1f,.72f,.19f) :
                        item.Id == "battery" ? new Color(.65f,.49f,.87f) : new Color(.97f,.45f,.28f);
            Box("Pickup marker",new Vector3(0,-.785f,0),new Vector3(1.05f,.03f,1.05f),color,group.transform);
            if (item.Id=="notebook")
            {
                Box("Cover",Vector3.zero,new Vector3(.76f,.19f,.62f),color,group.transform);
                Box("Pages",new Vector3(0,.11f,0),new Vector3(.62f,.045f,.51f),Color.white,group.transform);
            }
            else if (item.Id=="pencil")
            {
                var pencil=Shape(PrimitiveType.Cylinder,"Pencil",Vector3.zero,new Vector3(.13f,.53f,.13f),color,group.transform);
                pencil.transform.rotation=Quaternion.Euler(0,0,45);
            }
            else if (item.Id=="battery")
            {
                Box("Training battery",Vector3.zero,new Vector3(.54f,.67f,.43f),color,group.transform);
                Box("Terminal",new Vector3(0,.38f,0),new Vector3(.12f,.11f,.12f),Color.white,group.transform);
            }
            else
            {
                // A stylized spool representing the virtual cable pickup.
                Shape(PrimitiveType.Cylinder,"Cable spool",Vector3.zero,new Vector3(.5f,.17f,.5f),color,group.transform);
                Shape(PrimitiveType.Cylinder,"Spool core",Vector3.zero,new Vector3(.23f,.20f,.23f),new Color(.28f,.36f,.37f),group.transform);
            }
            pickups.Add(item.Id,group);
        }
        private void Tree(float x,float z)
        {
            Shape(PrimitiveType.Cylinder,"Tree trunk",new Vector3(x,.85f,z),new Vector3(.34f,.85f,.34f),new Color(.43f,.32f,.21f),transform);
            Shape(PrimitiveType.Sphere,"Canopy",new Vector3(x,2.35f,z),new Vector3(2.15f,2.65f,2.15f),new Color(.27f,.48f,.31f),transform);
        }
        private Material Shared(Color color)
        {
            if (palette.TryGetValue(color,out var existing)) return existing;
            var material = new Material(template) { color=color, enableInstancing=true };
            palette.Add(color,material); return material;
        }
        private GameObject Box(string label,Vector3 position,Vector3 size,Color color,Transform parent,bool collision=false)
            => Shape(PrimitiveType.Cube,label,position,size,color,parent,collision);
        private GameObject Shape(PrimitiveType primitive,string label,Vector3 position,Vector3 size,Color color,Transform parent,bool collision=false)
        {
            var obj=GameObject.CreatePrimitive(primitive);
            obj.name=label; obj.transform.SetParent(parent,false); obj.transform.localPosition=position; obj.transform.localScale=size;
            var renderer=obj.GetComponent<Renderer>(); renderer.sharedMaterial=Shared(color);
            renderer.shadowCastingMode=ShadowCastingMode.On; renderer.receiveShadows=true;
            if (!collision) { var collider=obj.GetComponent<Collider>(); if(collider) { collider.enabled=false; Destroy(collider); } }
            return obj;
        }
        public void Refresh(TrainingMission mission)
        {
            foreach(var item in TrainingCatalog.Items) pickups[item.Id].SetActive(!mission.HasItem(item.Id));
            if (rendered && mission.Complete==lastComplete) return;
            rendered=true; lastComplete=mission.Complete;
            foreach(var window in windows) window.sharedMaterial=lastComplete?brightWindow:darkWindow;
            stationLamp.sharedMaterial=lastComplete?brightWindow:darkWindow;
        }
        private void OnDestroy()
        {
            foreach(var material in palette.Values) if(material) Destroy(material);
        }
    }
}
