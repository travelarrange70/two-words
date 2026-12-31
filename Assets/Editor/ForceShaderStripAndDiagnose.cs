using System.Collections.Generic;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Rendering;
using UnityEngine;
using UnityEngine.Rendering;

public class ForceShaderStripAndDiagnose : IPreprocessShaders
{
    public int callbackOrder => -1000;

    static readonly HashSet<string> KillPasses = new HashSet<string>
    {
        "Universal Forward", "UniversalForward", "Universal2D",
        "Universal Forward Only", "ForwardOnly", "GBuffer", "Deferred",
        "ShadowCaster", "DepthOnly", "DepthNormals", "Meta",
        "SceneSelectionPass", "Picking", "MotionVectors", "HDRP", "RayTracing"
    };

    public void OnProcessShader(Shader shader, ShaderSnippetData snippet, IList<ShaderCompilerData> data)
    {
        if (data.Count > 500)
            Debug.Log($"[Stripper] {shader.name} / pass='{snippet.passName}' → {data.Count} variants BEFORE");

        bool kill = false;

        if (!string.IsNullOrEmpty(snippet.passName))
        {
            foreach (var bad in KillPasses)
            {
                if (snippet.passName.IndexOf(bad, System.StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    kill = true;
                    break;
                }
            }
        }

        string name = shader.name ?? "";
        if (name.Contains("Universal") || name.Contains("HDRP") ||
            name.Contains("High Definition") ||
            (name.Contains("Lit") && name.Contains("URP")))
        {
            kill = true;
        }

        if (kill)
            data.Clear();
    }

    [MenuItem("TwoWords/Diagnose Render Pipeline")]
    public static void Diagnose()
    {
        Debug.Log("=== Render Pipeline Diagnosis ===");
        Debug.Log($"currentRenderPipeline  = {GraphicsSettings.currentRenderPipeline}");
        Debug.Log($"defaultRenderPipeline  = {GraphicsSettings.defaultRenderPipeline}");
        Debug.Log($"QualitySettings.renderPipeline = {QualitySettings.renderPipeline}");
        Debug.Log($"renderPipelineAsset    = {GraphicsSettings.renderPipelineAsset}");

        var so = new SerializedObject(GraphicsSettings.GetGraphicsSettings());
        var map = so.FindProperty("m_RenderPipelineGlobalSettingsMap");
        Debug.Log(map != null
            ? $"m_RenderPipelineGlobalSettingsMap size = {map.arraySize}"
            : "m_RenderPipelineGlobalSettingsMap not found");
    }

    [MenuItem("TwoWords/Force Clean Shader Cache")]
    public static void CleanShaderCache()
    {
        string cache = "Library/ShaderCache";
        if (System.IO.Directory.Exists(cache))
        {
            FileUtil.DeleteFileOrDirectory(cache);
            Debug.Log("Deleted Library/ShaderCache");
        }
        AssetDatabase.Refresh();
    }
}
