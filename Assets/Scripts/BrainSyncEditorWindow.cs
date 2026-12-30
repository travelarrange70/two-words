#if UNITY_EDITOR
using System;
using System.IO;
using UnityEditor;
using UnityEngine;

namespace TwoWords.EditorTools
{
    /// <summary>
    /// Unity Editor Bridge for TwoWords Unified Brain & Lock System.
    /// Provides one-click status checks, file locking, and memory synchronization directly inside Unity.
    /// </summary>
    [InitializeOnLoad]
    public class BrainSyncEditorWindow : EditorWindow
    {
        private const string SharedBrainPath = @"C:\Users\x\.antigravity-shared-memory\SHARED_BRAIN.json";
        private const string LocalBrainPath = @"C:\Users\x\Desktop\TwoWords\SHARED_BRAIN.json";
        private static string activeFile = "Assets/Scripts/PlayerAvatarController.cs";
        private static string lockPurpose = "Unity 3D Immersion & Camera Integration";
        private static string lastStatusMessage = "Ready.";

        [MenuItem("TwoWords/🧠 Shared Brain & Lock Window")]
        public static void ShowWindow()
        {
            var window = GetWindow<BrainSyncEditorWindow>("Shared Brain");
            window.minSize = new Vector2(380, 420);
        }

        private void OnGUI()
        {
            GUILayout.Space(10);
            GUILayout.Label("🧠 TwoWords Unified Agent Brain", EditorStyles.boldLabel);
            GUILayout.Label("Share state, history, and single-file locks with Antigravity, Claude, and Gemini.", EditorStyles.wordWrappedMiniLabel);
            GUILayout.Space(10);

            EditorGUILayout.HelpBox($"Shared Memory:\n{SharedBrainPath}", MessageType.None);
            GUILayout.Space(10);

            // Read lock state
            string currentLockInfo = GetCurrentLockStatus();
            bool isLocked = !string.IsNullOrEmpty(currentLockInfo);

            if (isLocked)
            {
                GUI.color = new Color(1f, 0.4f, 0.4f);
                EditorGUILayout.HelpBox($"🔒 LOCKED:\n{currentLockInfo}", MessageType.Warning);
                GUI.color = Color.white;

                if (GUILayout.Button("🔓 Release Lock (as Unity/User)", GUILayout.Height(30)))
                {
                    ExecutePowerShellCommand("unlock -Agent \"Unity\"");
                    lastStatusMessage = "Lock released.";
                }
            }
            else
            {
                GUI.color = new Color(0.4f, 1f, 0.5f);
                EditorGUILayout.HelpBox("🔓 FILE LOCK: [FREE]\nNo agent is currently holding a file lock.", MessageType.Info);
                GUI.color = Color.white;

                GUILayout.Space(5);
                activeFile = EditorGUILayout.TextField("Target File:", activeFile);
                lockPurpose = EditorGUILayout.TextField("Purpose:", lockPurpose);

                if (GUILayout.Button("🔒 Acquire Lock (as Unity/User)", GUILayout.Height(30)))
                {
                    ExecutePowerShellCommand($"lock -File \"{activeFile}\" -Agent \"Unity\" -Purpose \"{lockPurpose}\"");
                    lastStatusMessage = $"Locked {activeFile}.";
                }
            }

            GUILayout.Space(15);
            GUILayout.Label("Quick Actions:", EditorStyles.boldLabel);

            if (GUILayout.Button("🔄 Sync Status from Shared Brain"))
            {
                ExecutePowerShellCommand("status");
                lastStatusMessage = "Synced status at " + DateTime.Now.ToString("HH:mm:ss");
            }

            if (GUILayout.Button("📂 Open Shared Memory Folder"))
            {
                EditorUtility.RevealInFinder(SharedBrainPath);
            }

            GUILayout.Space(10);
            EditorGUILayout.HelpBox($"Status: {lastStatusMessage}", MessageType.None);
        }

        private static string GetCurrentLockStatus()
        {
            try
            {
                string targetPath = File.Exists(SharedBrainPath) ? SharedBrainPath : LocalBrainPath;
                if (!File.Exists(targetPath)) return null;

                string json = File.ReadAllText(targetPath);
                if (json.Contains("\"file\": null") || !json.Contains("\"file\":")) return null;

                // Simple parser without complex dependencies
                int idx = json.IndexOf("\"currentFileLock\":");
                if (idx != -1)
                {
                    int endIdx = json.IndexOf("}", idx);
                    if (endIdx != -1)
                    {
                        return json.Substring(idx, endIdx - idx + 1);
                    }
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning("[BrainSync] Check lock error: " + ex.Message);
            }
            return null;
        }

        private static void ExecutePowerShellCommand(string args)
        {
            try
            {
                string scriptPath = @"C:\Users\x\.antigravity-shared-memory\brain-sync.ps1";
                var startInfo = new System.Diagnostics.ProcessStartInfo
                {
                    FileName = "powershell.exe",
                    Arguments = $"-NoProfile -ExecutionPolicy Bypass -File \"{scriptPath}\" {args}",
                    CreateNoWindow = true,
                    UseShellExecute = false,
                    RedirectStandardOutput = true
                };

                using (var process = System.Diagnostics.Process.Start(startInfo))
                {
                    string output = process.StandardOutput.ReadToEnd();
                    process.WaitForExit();
                    Debug.Log($"[BrainSync Output]:\n{output}");
                }
            }
            catch (Exception ex)
            {
                Debug.LogError("[BrainSync] Failed to execute CLI: " + ex.Message);
            }
        }
    }
}
#endif
