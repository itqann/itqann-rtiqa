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
                    (!AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(PipelinePath) ||
                     !AssetDatabase.LoadAssetAtPath<Material>(MaterialPath)))
                    Prepare();
            };
        }

        [MenuItem("Rtiqa World/Prepare foundation")]
        public static void Prepare()
        {
            if (EditorApplication.isPlayingOrWillChangePlaymode)
                throw new BuildFailedException("Exit Play mode before preparing Rtiqa World.");

            var pipeline = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(PipelinePath);
            if (!pipeline)
            {
                if (AssetDatabase.LoadAssetAtPath<ScriptableRendererData>("Assets/UniversalRenderer.asset"))
                    throw new BuildFailedException("Existing UniversalRenderer.asset needs review before initial setup.");
                pipeline = UniversalRenderPipelineAsset.Create();
                AssetDatabase.CreateAsset(pipeline,PipelinePath);
                pipeline.LoadBuiltinRendererData(RendererType.UniversalRenderer);
                pipeline.renderScale=.85f;
                pipeline.msaaSampleCount=2;
                pipeline.supportsHDR=false;
                pipeline.mainLightShadowmapResolution=1024;
                pipeline.shadowDistance=24;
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
            Debug.Log("Rtiqa World foundation prepared. Open TrainingCity and enter Play mode.");
        }
    }

    public sealed class FoundationBuildGuard : IPreprocessBuildWithReport
    {
        public int callbackOrder=>0;
        public void OnPreprocessBuild(BuildReport report)
        {
            if (!(GraphicsSettings.defaultRenderPipeline is UniversalRenderPipelineAsset) ||
                !(AssetDatabase.LoadAssetAtPath<Material>(FoundationSetup.MaterialPath)))
                throw new BuildFailedException("Run Rtiqa World > Prepare foundation, then verify the URP settings.");
        }
    }
}
