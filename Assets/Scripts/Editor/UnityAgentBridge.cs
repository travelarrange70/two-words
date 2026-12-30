#if UNITY_EDITOR
using System;
using System.Net;
using System.Text;
using System.Threading;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace TwoWords.Editor
{
    /// <summary>
    /// Lightweight zero-dependency Agent Bridge for the Unity Editor.
    /// Opens a local HTTP API on localhost:8080 allowing Antigravity and Claude agents
    /// to inspect scenes, create objects, run tests, and execute editor operations in real-time.
    /// </summary>
    [InitializeOnLoad]
    public static class UnityAgentBridge
    {
        private const int Port = 6400;
        private static HttpListener _listener;
        private static Thread _listenerThread;
        private static bool _isRunning = false;

        static UnityAgentBridge()
        {
            EditorApplication.delayCall += AutoStart;
        }

        [MenuItem("Tools/Antigravity Bridge/Start Agent Server", false, 1)]
        public static void StartServer()
        {
            if (_isRunning)
            {
                Debug.Log($"[UnityAgentBridge] Server is already running on http://localhost:{Port}/");
                return;
            }

            try
            {
                _listener = new HttpListener();
                _listener.Prefixes.Add($"http://localhost:{Port}/");
                _listener.Prefixes.Add($"http://127.0.0.1:{Port}/");
                _listener.Start();

                _isRunning = true;
                _listenerThread = new Thread(ListenLoop) { IsBackground = true };
                _listenerThread.Start();

                Debug.Log($"<color=#00FF66>[UnityAgentBridge] Agent Server STARTED on http://localhost:{Port}/</color>");
            }
            catch (Exception ex)
            {
                Debug.LogError($"[UnityAgentBridge] Failed to start server: {ex.Message}");
            }
        }

        [MenuItem("Tools/Antigravity Bridge/Stop Agent Server", false, 2)]
        public static void StopServer()
        {
            _isRunning = false;
            try
            {
                _listener?.Stop();
                _listener?.Close();
                _listenerThread?.Abort();
            }
            catch { }
            Debug.Log("[UnityAgentBridge] Server stopped.");
        }

        private static void AutoStart()
        {
            if (!_isRunning)
            {
                StartServer();
            }
        }

        private static void ListenLoop()
        {
            while (_isRunning && _listener != null && _listener.IsListening)
            {
                try
                {
                    HttpListenerContext context = _listener.GetContext();
                    ThreadPool.QueueUserWorkItem((state) => HandleRequest(context));
                }
                catch
                {
                    // Listener stopped
                }
            }
        }

        private static void HandleRequest(HttpListenerContext context)
        {
            HttpListenerRequest request = context.Request;
            HttpListenerResponse response = context.Response;

            // CORS headers
            response.Headers.Add("Access-Control-Allow-Origin", "*");
            response.Headers.Add("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
            response.Headers.Add("Access-Control-Allow-Headers", "Content-Type");

            if (request.HttpMethod == "OPTIONS")
            {
                response.StatusCode = 200;
                response.Close();
                return;
            }

            string path = request.Url.AbsolutePath.ToLowerInvariant();
            string responseJson = "{}";

            try
            {
                switch (path)
                {
                    case "/status":
                    case "/ping":
                        responseJson = $"{{\"status\":\"connected\",\"unityVersion\":\"{Application.unityVersion}\",\"isPlaying\":{EditorApplication.isPlaying.ToString().ToLower()},\"isCompiling\":{EditorApplication.isCompiling.ToString().ToLower()}}}";
                        break;

                    case "/scene/hierarchy":
                        responseJson = GetSceneHierarchyJson();
                        break;

                    case "/editor/play":
                        EditorApplication.delayCall += () => EditorApplication.isPlaying = true;
                        responseJson = "{\"status\":\"play_mode_triggered\"}";
                        break;

                    case "/editor/stop":
                        EditorApplication.delayCall += () => EditorApplication.isPlaying = false;
                        responseJson = "{\"status\":\"play_mode_stopped\"}";
                        break;

                    case "/editor/save":
                        EditorApplication.delayCall += () => EditorSceneManager.SaveOpenScenes();
                        responseJson = "{\"status\":\"scenes_saved\"}";
                        break;

                    default:
                        responseJson = "{\"error\":\"Unknown endpoint\",\"available\":[\"/status\",\"/scene/hierarchy\",\"/editor/play\",\"/editor/stop\",\"/editor/save\"]}";
                        break;
                }

                byte[] buffer = Encoding.UTF8.GetBytes(responseJson);
                response.ContentType = "application/json";
                response.ContentLength64 = buffer.Length;
                response.OutputStream.Write(buffer, 0, buffer.Length);
                response.OutputStream.Close();
            }
            catch (Exception ex)
            {
                byte[] errorBuffer = Encoding.UTF8.GetBytes($"{{\"error\":\"{ex.Message}\"}}");
                response.StatusCode = 500;
                response.ContentType = "application/json";
                response.OutputStream.Write(errorBuffer, 0, errorBuffer.Length);
                response.OutputStream.Close();
            }
        }

        private static string GetSceneHierarchyJson()
        {
            var roots = EditorSceneManager.GetActiveScene().GetRootGameObjects();
            StringBuilder sb = new StringBuilder();
            sb.Append("{\"sceneName\":\"").Append(EditorSceneManager.GetActiveScene().name).Append("\",\"rootObjects\":[");

            for (int i = 0; i < roots.Length; i++)
            {
                if (i > 0) sb.Append(",");
                sb.Append("{\"name\":\"").Append(roots[i].name)
                  .Append("\",\"active\":").Append(roots[i].activeSelf.ToString().ToLower())
                  .Append(",\"childCount\":").Append(roots[i].transform.childCount)
                  .Append(",\"components\":[");

                var components = roots[i].GetComponents<Component>();
                for (int c = 0; c < components.Length; c++)
                {
                    if (components[c] == null) continue;
                    if (c > 0) sb.Append(",");
                    sb.Append("\"").Append(components[c].GetType().Name).Append("\"");
                }
                sb.Append("]}");
            }
            sb.Append("]}");
            return sb.ToString();
        }
    }
}
#endif
