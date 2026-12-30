using System.IO;
using UnityEngine;

public static class SaveSystem
{
    private static string SavePath =>
        Path.Combine(Application.persistentDataPath, "save.json");

    public static void Save(PlayerData data)
    {
        File.WriteAllText(SavePath, JsonUtility.ToJson(data, true));
    }

    public static PlayerData Load()
    {
        if (!File.Exists(SavePath))
            return new PlayerData();

        return JsonUtility.FromJson<PlayerData>(File.ReadAllText(SavePath));
    }
}

[System.Serializable]
public class PlayerData
{
    public int score;
    public int level;
    public Vector3 position;
}
