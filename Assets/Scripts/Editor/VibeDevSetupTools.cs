using UnityEditor;
using UnityEngine;

public class VibeDevSetupTools
{
    [MenuItem("VibeDev/Check Installed Packages & Setup")]
    public static void ShowSetupGuide()
    {
        Debug.Log("== VibeDev Setup Guidance ==");
        Debug.Log("1. Visual Scripting (Bolt): Built-in under Project Settings > Visual Scripting.");
        Debug.Log("2. Unity Muse / AI: Install via Window > Package Manager > Unity Registry > Unity Muse.");
        Debug.Log("3. FBX Importer & ProBuilder: Install ProBuilder via Package Manager for in-editor grayboxing.");
    }
}
