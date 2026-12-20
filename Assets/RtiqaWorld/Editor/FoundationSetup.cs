using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Rtiqa.World.Editor
{
    public static class FoundationSetup
    {
        public const string PipelinePath = "Assets/RtiqaWorld/RtiqaMobileURP.asset";
        public const string RendererPath = "Assets/RtiqaWorld/RtiqaMobileURP_Renderer.asset";
        public const string MaterialPath = "Assets/Resources/RtiqaWorld/WorldLit.mat";
        public const string ScenePath = "Assets/RtiqaWorld/Scenes/TrainingCity.unity";

        // The editor creates version-specific URP assets from the installed package.
        // Existing assets and custom quality settings are preserved by subsequent imports.
        [InitializeOnLoadMethod]
        private static void SchedulePreparation()
        {
            EditorApplication.delayCall += () =>
            {
                if (!EditorApplication.isPlayingOrWillChangePlaymode &&
                    !IsPrepared())
                    Prepare();
            };
        }

        [MenuItem("Rtiqa World/Prepare foundation")]
        public static void Prepare()
        {
            if (EditorApplication.isPlayingOrWillChangePlaymode)
                throw new BuildFailedException("Exit Play mode before preparing Rtiqa World.");

            var pipeline = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(PipelinePath);
            if (!pipeline || !HasPersistentDefaultRenderer(pipeline))
            {
                var renderer = AssetDatabase.LoadAssetAtPath<UniversalRendererData>(RendererPath);
                if (!renderer)
                {
                    if (AssetDatabase.LoadMainAssetAtPath(RendererPath))
                        throw new BuildFailedException("Renderer path is occupied by an incompatible asset.");
                    renderer = ScriptableObject.CreateInstance<UniversalRendererData>();
                    AssetDatabase.CreateAsset(renderer, RendererPath);
                }
                ResourceReloader.ReloadAllNullIn(renderer, "Packages/com.unity.render-pipelines.universal");
                EditorUtility.SetDirty(renderer);
                if (!pipeline)
                {
                    if (AssetDatabase.LoadMainAssetAtPath(PipelinePath))
                        throw new BuildFailedException("Pipeline path is occupied by an incompatible asset.");
                    pipeline = UniversalRenderPipelineAsset.Create(renderer);
                    AssetDatabase.CreateAsset(pipeline, PipelinePath);
                    pipeline.renderScale=.85f;
                    pipeline.msaaSampleCount=2;
                    pipeline.supportsHDR=false;
                    pipeline.mainLightShadowmapResolution=1024;
                    pipeline.shadowDistance=24;
                }
                else
                {
                    // Repair only an invalid default renderer reference, preserving other renderer slots.
                    var serialized = new SerializedObject(pipeline);
                    var list = serialized.FindProperty("m_RendererDataList");
                    var index = serialized.FindProperty("m_DefaultRendererIndex");
                    if (list == null || index == null)
                        throw new BuildFailedException("URP renderer serialization changed. Review the pipeline in the Inspector.");
                    if (list.arraySize == 0) list.arraySize = 1;
                    if (index.intValue < 0 || index.intValue >= list.arraySize) index.intValue = 0;
                    list.GetArrayElementAtIndex(index.intValue).objectReferenceValue = renderer;
                    serialized.ApplyModifiedPropertiesWithoutUndo();
                }
                EditorUtility.SetDirty(pipeline);
            }

            if (!System.IO.Directory.Exists("Assets/Resources/RtiqaWorld"))
            {
                System.IO.Directory.CreateDirectory("Assets/Resources/RtiqaWorld");
                AssetDatabase.Refresh();
            }
            if (!GraphicsSettings.defaultRenderPipeline)
                GraphicsSettings.defaultRenderPipeline=pipeline;
            if (!AssetDatabase.LoadAssetAtPath<Material>(MaterialPath))
            {
                if (AssetDatabase.LoadMainAssetAtPath(MaterialPath))
                    throw new BuildFailedException("Material path is occupied by an incompatible asset.");
                var shader=Shader.Find("Universal Render Pipeline/Lit");
                if (!shader) throw new BuildFailedException("URP Lit shader is unavailable. Check Universal RP package.");
                var material=new Material(shader) { name="WorldLit",enableInstancing=true };
                AssetDatabase.CreateAsset(material,MaterialPath);
            }
            PlayerSettings.companyName="Rtiqa";
            PlayerSettings.productName="Rtiqa World";
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android,"com.rtiqa.world");
            PlayerSettings.defaultInterfaceOrientation=UIOrientation.LandscapeLeft;
            if (EditorBuildSettings.scenes.Length==0)
                EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(ScenePath,true)};
            AssetDatabase.SaveAssets();
            if (!IsPrepared())
                throw new BuildFailedException("Review the active quality-level URP, WorldLit material and enabled TrainingCity scene.");
            Debug.Log("Rtiqa World foundation prepared. Open TrainingCity and enter Play mode.");
        }
        private static bool HasPersistentDefaultRenderer(UniversalRenderPipelineAsset pipeline)
        {
            if (!pipeline) return false;
            var serialized = new SerializedObject(pipeline);
            var list = serialized.FindProperty("m_RendererDataList");
            var index = serialized.FindProperty("m_DefaultRendererIndex");
            if (list == null || index == null || index.intValue < 0 || index.intValue >= list.arraySize)
                return false;
            var renderer = list.GetArrayElementAtIndex(index.intValue).objectReferenceValue;
            return renderer is UniversalRendererData && EditorUtility.IsPersistent(renderer);
        }

        internal static bool IsPrepared()
        {
            var pipeline = GraphicsSettings.defaultRenderPipeline as UniversalRenderPipelineAsset;
            var active = QualitySettings.renderPipeline ? QualitySettings.renderPipeline : pipeline;
            var material = AssetDatabase.LoadAssetAtPath<Material>(MaterialPath);
            if (!HasPersistentDefaultRenderer(pipeline) ||
                !HasPersistentDefaultRenderer(active as UniversalRenderPipelineAsset) ||
                !material || !material.shader || material.shader.name != "Universal Render Pipeline/Lit" ||
                !AssetDatabase.LoadAssetAtPath<SceneAsset>(ScenePath)) return false;
            foreach (var scene in EditorBuildSettings.scenes)
                if (scene.enabled && scene.path == ScenePath) return true;
            return false;
        }
    }

    public sealed class FoundationBuildGuard : IPreprocessBuildWithReport
    {
        public int callbackOrder=>0;
        public void OnPreprocessBuild(BuildReport report)
        {
            if (!FoundationSetup.IsPrepared())
                throw new BuildFailedException("Run Rtiqa World > Prepare foundation, then verify the URP settings.");
        }
    }
}
