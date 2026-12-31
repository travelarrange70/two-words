#if UNITY_EDITOR
using System.Collections.Generic;
using UnityEditor.Build;
using UnityEditor.Rendering;
using UnityEngine;
using UnityEngine.Rendering;

namespace TwoWords.Editor
{
    /// <summary>
    /// Strips unused HDRP/DXR/RayTracing and URP shader passes during player builds
    /// when the project is using the Built-in Render Pipeline (GraphicsSettings.currentRenderPipeline == null).
    /// Prevents Cesium/HDRP/URP Resources shaders from generating ~940k+ unused variants
    /// and causing batch player builds to stall/OOM (~36 GB prep observed).
    /// </summary>
    public sealed class TwoWordsShaderStripper : IPreprocessShaders
    {
        public int callbackOrder => 0;

        private static readonly HashSet<string> UnusedPasses = new HashSet<string>
        {
            "RayTracingPrepass",
            "IndirectDXR",
            "VisibilityDXR",
            "ForwardDXR",
            "GBufferDXR",
            "DebugDXR",
            "PathTracingDXR",
            "Universal Forward",
            "Universal2D",
            "DepthNormals",
            "DepthNormalsOnly",
            "MotionVectors",
            "GBuffer",
            "SceneSelectionPass",
            "ScenePickingPass",
            "Meta",
        };

        public void OnProcessShader(Shader shader, ShaderSnippetData snippet, IList<ShaderCompilerData> data)
        {
            // Only strip unused SRP passes when no Scriptable Render Pipeline is active (Built-in RP).
            if (GraphicsSettings.currentRenderPipeline != null)
                return;

            string passName = snippet.passName;
            if (!string.IsNullOrEmpty(passName) && UnusedPasses.Contains(passName))
            {
                data.Clear();
                return;
            }

            string shaderName = shader != null ? shader.name : string.Empty;
            if (shaderName.StartsWith("Cesium/", System.StringComparison.Ordinal) ||
                shaderName.StartsWith("Hidden/HDRP/", System.StringComparison.Ordinal) ||
                shaderName.StartsWith("Hidden/Universal/", System.StringComparison.Ordinal) ||
                shaderName.StartsWith("Hidden/VFX/", System.StringComparison.Ordinal) ||
                shaderName == "Hidden/VoxelizeShader")
            {
                data.Clear();
            }
        }
    }
}
#endif
