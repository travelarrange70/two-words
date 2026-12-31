#if UNITY_EDITOR
using System.Linq;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

/// <summary>
/// Builds the enabled Build Settings scenes for Windows 64-bit to Build/Windows/TwoWords.exe.
/// Run with:
///   Unity.exe -batchmode -quit -nographics -buildTarget StandaloneWindows64 \
///     -executeMethod BuildWindowsPlayer.Build -projectPath &lt;project&gt;
/// </summary>
public static class BuildWindowsPlayer
{
    private const string OutputPath = "Build/Windows/TwoWords.exe";

    [MenuItem("Tools/TwoWords/Build Windows Player")]
    public static void Build()
    {
        var scenes = EditorBuildSettings.scenes.Where(s => s.enabled).Select(s => s.path).ToArray();
        if (scenes.Length == 0)
        {
            Debug.LogError("[BuildWindowsPlayer] No enabled scenes in Build Settings.");
            EditorApplication.Exit(2);
            return;
        }

        var options = new BuildPlayerOptions
        {
            scenes = scenes,
            locationPathName = OutputPath,
            target = BuildTarget.StandaloneWindows64,
            options = BuildOptions.None,
        };

        Debug.Log($"[BuildWindowsPlayer] Building {scenes.Length} scene(s) -> {OutputPath}");
        var report = BuildPipeline.BuildPlayer(options);
        var summary = report.summary;

        Debug.Log($"[BuildWindowsPlayer] result={summary.result} errors={summary.totalErrors} " +
                  $"warnings={summary.totalWarnings} time={summary.totalTime}");

        if (summary.result != BuildResult.Succeeded)
        {
            foreach (var step in report.steps)
            {
                foreach (var message in step.messages)
                {
                    if (message.type == LogType.Error || message.type == LogType.Exception)
                        Debug.LogError($"[BuildWindowsPlayer] {step.name}: {message.content}");
                }
            }
            EditorApplication.Exit(1);
            return;
        }

        if (!System.IO.File.Exists(OutputPath))
        {
            Debug.LogError($"[BuildWindowsPlayer] Build reported success but output is missing: {OutputPath}");
            EditorApplication.Exit(1);
            return;
        }

        Debug.Log($"[BuildWindowsPlayer] SUCCESS {OutputPath}");
        EditorApplication.Exit(0);
    }
}
#endif