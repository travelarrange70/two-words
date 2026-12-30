using UnityEngine;

namespace TwoWords.Gameplay
{
    /// <summary>
    /// Generates high-quality procedural 2D pixel-art / icon sprite textures at runtime for Unity world objects.
    /// Provides customized procedural sprites for Pirate Ships, Treasure Chests, Explosions, Medical Posts, and Mines.
    /// </summary>
    public static class ProceduralSpriteGenerator
    {
        public static Sprite CreateProceduralSprite(WorldObjectType type, int resolution = 64)
        {
            Texture2D tex = new Texture2D(resolution, resolution, TextureFormat.RGBA32, false);
            tex.filterMode = FilterMode.Point; // Crisp retro/pixel art look
            tex.wrapMode = TextureWrapMode.Clamp;

            Color transparent = new Color(0, 0, 0, 0);
            Color[] pixels = new Color[resolution * resolution];
            for (int i = 0; i < pixels.Length; i++) pixels[i] = transparent;

            int center = resolution / 2;
            float radius = resolution * 0.42f;

            switch (type)
            {
                case WorldObjectType.PirateShip:
                    DrawPirateShipSprite(pixels, resolution, center);
                    break;
                case WorldObjectType.TreasureChest:
                    DrawTreasureChestSprite(pixels, resolution, center);
                    break;
                case WorldObjectType.NavalMine:
                    DrawNavalMineSprite(pixels, resolution, center, radius);
                    break;
                case WorldObjectType.MedicalPost:
                    DrawMedicalCrossSprite(pixels, resolution, center);
                    break;
                case WorldObjectType.RepairDock:
                    DrawAnchorSprite(pixels, resolution, center);
                    break;
                case WorldObjectType.EnergyRelic:
                default:
                    DrawRelicGemSprite(pixels, resolution, center);
                    break;
            }

            tex.SetPixels(pixels);
            tex.Apply();

            return Sprite.Create(tex, new Rect(0, 0, resolution, resolution), new Vector2(0.5f, 0.5f), resolution);
        }

        private static void DrawPirateShipSprite(Color[] pixels, int res, int center)
        {
            Color hullColor = new Color(0.35f, 0.18f, 0.08f); // Wood brown
            Color hullTrim = new Color(0.85f, 0.65f, 0.15f); // Gold rim
            Color sailColor = new Color(0.95f, 0.95f, 0.95f); // White canvas
            Color flagBlack = new Color(0.1f, 0.1f, 0.1f);
            Color skullWhite = Color.white;

            for (int y = 0; y < res; y++)
            {
                for (int x = 0; x < res; x++)
                {
                    // Hull (trapezoid at bottom)
                    if (y >= 10 && y <= 24 && x >= (center - (y - 5)) && x <= (center + (y - 5)))
                    {
                        pixels[y * res + x] = (y == 24 || x == (center - (y - 5)) || x == (center + (y - 5))) ? hullTrim : hullColor;
                    }
                    // Mast (vertical pole)
                    else if (x >= center - 1 && x <= center + 1 && y > 24 && y < 58)
                    {
                        pixels[y * res + x] = hullColor;
                    }
                    // Main Sail (billowing trapezoid)
                    else if (y >= 28 && y <= 48 && x >= center - 16 && x <= center + 16)
                    {
                        float curve = Mathf.Sin((y - 28) / 20f * Mathf.PI) * 4f;
                        if (x >= center - 16 - curve && x <= center + 16 + curve)
                        {
                            pixels[y * res + x] = sailColor;
                        }
                    }
                    // Jolly Roger Pirate Flag on Top Mast
                    else if (y >= 49 && y <= 57 && x >= center && x <= center + 14)
                    {
                        pixels[y * res + x] = flagBlack;
                        // Skull dot in flag
                        if (x >= center + 5 && x <= center + 8 && y >= 52 && y <= 55)
                        {
                            pixels[y * res + x] = skullWhite;
                        }
                    }
                }
            }
        }

        private static void DrawTreasureChestSprite(Color[] pixels, int res, int center)
        {
            Color wood = new Color(0.5f, 0.28f, 0.12f);
            Color gold = new Color(1f, 0.85f, 0.1f);
            Color shadow = new Color(0.25f, 0.14f, 0.05f);

            for (int y = 0; y < res; y++)
            {
                for (int x = 0; x < res; x++)
                {
                    if (y >= 14 && y <= 46 && x >= 14 && x <= 50)
                    {
                        // Gold corner bands and rim
                        if (x <= 17 || x >= 47 || y <= 16 || y == 32 || y >= 44)
                        {
                            pixels[y * res + x] = gold;
                        }
                        // Center lock
                        else if (y >= 28 && y <= 34 && x >= center - 3 && x <= center + 3)
                        {
                            pixels[y * res + x] = gold;
                        }
                        else
                        {
                            pixels[y * res + x] = (y < 30) ? wood : shadow;
                        }
                    }
                }
            }
        }

        private static void DrawNavalMineSprite(Color[] pixels, int res, int center, float radius)
        {
            Color iron = new Color(0.2f, 0.22f, 0.25f);
            Color spike = new Color(0.9f, 0.25f, 0.15f);
            Color glow = new Color(1f, 0.4f, 0.1f, 0.8f);

            for (int y = 0; y < res; y++)
            {
                for (int x = 0; x < res; x++)
                {
                    float dist = Vector2.Distance(new Vector2(x, y), new Vector2(center, center));
                    // Central sphere
                    if (dist <= radius * 0.7f)
                    {
                        pixels[y * res + x] = iron;
                    }
                    // Pulsing contact horns/spikes in 8 directions
                    else if (dist <= radius)
                    {
                        float angle = Mathf.Atan2(y - center, x - center) * Mathf.Rad2Deg;
                        float mod = Mathf.Abs((angle + 360f) % 45f);
                        if (mod <= 5f || mod >= 40f)
                        {
                            pixels[y * res + x] = spike;
                        }
                    }
                    else if (dist <= radius * 1.15f)
                    {
                        float angle = Mathf.Atan2(y - center, x - center) * Mathf.Rad2Deg;
                        float mod = Mathf.Abs((angle + 360f) % 45f);
                        if (mod <= 4f || mod >= 41f)
                        {
                            pixels[y * res + x] = glow;
                        }
                    }
                }
            }
        }

        private static void DrawMedicalCrossSprite(Color[] pixels, int res, int center)
        {
            Color circleBg = new Color(0.92f, 0.95f, 0.98f);
            Color redCross = new Color(0.9f, 0.15f, 0.2f);
            Color greenHalo = new Color(0.1f, 0.85f, 0.45f);

            for (int y = 0; y < res; y++)
            {
                for (int x = 0; x < res; x++)
                {
                    float dist = Vector2.Distance(new Vector2(x, y), new Vector2(center, center));
                    if (dist <= 24f && dist >= 21f)
                    {
                        pixels[y * res + x] = greenHalo;
                    }
                    else if (dist < 21f)
                    {
                        // Red cross arms
                        bool vBar = (x >= center - 4 && x <= center + 4 && y >= center - 14 && y <= center + 14);
                        bool hBar = (y >= center - 4 && y <= center + 4 && x >= center - 14 && x <= center + 14);
                        pixels[y * res + x] = (vBar || hBar) ? redCross : circleBg;
                    }
                }
            }
        }

        private static void DrawAnchorSprite(Color[] pixels, int res, int center)
        {
            Color steel = new Color(0.15f, 0.45f, 0.65f);
            Color gold = new Color(1f, 0.85f, 0.2f);

            for (int y = 0; y < res; y++)
            {
                for (int x = 0; x < res; x++)
                {
                    // Ring on top
                    float topDist = Vector2.Distance(new Vector2(x, y), new Vector2(center, 48));
                    if (topDist <= 6f && topDist >= 3f)
                    {
                        pixels[y * res + x] = gold;
                    }
                    // Central shank
                    else if (x >= center - 2 && x <= center + 2 && y >= 14 && y <= 45)
                    {
                        pixels[y * res + x] = steel;
                    }
                    // Stock crossbar
                    else if (y >= 40 && y <= 43 && x >= center - 14 && x <= center + 14)
                    {
                        pixels[y * res + x] = gold;
                    }
                    // Curved flukes at bottom
                    else if (y >= 12 && y <= 26)
                    {
                        float curveDist = Vector2.Distance(new Vector2(x, y), new Vector2(center, 26));
                        if (curveDist <= 18f && curveDist >= 14f && y <= 24)
                        {
                            pixels[y * res + x] = steel;
                        }
                    }
                }
            }
        }

        private static void DrawRelicGemSprite(Color[] pixels, int res, int center)
        {
            Color cyan = new Color(0f, 0.95f, 1f);
            Color darkCyan = new Color(0f, 0.45f, 0.6f);
            Color shine = Color.white;

            for (int y = 0; y < res; y++)
            {
                for (int x = 0; x < res; x++)
                {
                    int dx = Mathf.Abs(x - center);
                    int dy = Mathf.Abs(y - center);
                    if (dx + dy <= 22)
                    {
                        if (x < center - 3 && y > center + 3)
                        {
                            pixels[y * res + x] = shine;
                        }
                        else if (x > center)
                        {
                            pixels[y * res + x] = darkCyan;
                        }
                        else
                        {
                            pixels[y * res + x] = cyan;
                        }
                    }
                }
            }
        }
    }

    /// <summary>
    /// Animates 2D Sprite elements with frame pulsing, squash/stretch bob, and rotation glow.
    /// </summary>
    public class AnimatedWorldSprite : MonoBehaviour
    {
        public float pulseScale = 0.12f;
        public float pulseFrequency = 3.0f;
        public float swayAngle = 6.0f;
        public float swayFrequency = 2.0f;

        private Vector3 _baseScale;

        private void Start()
        {
            _baseScale = transform.localScale;
        }

        private void Update()
        {
            float scaleMod = 1f + Mathf.Sin(Time.time * pulseFrequency) * pulseScale;
            transform.localScale = new Vector3(_baseScale.x * scaleMod, _baseScale.y * (2f - scaleMod), _baseScale.z);

            float roll = Mathf.Sin(Time.time * swayFrequency) * swayAngle;
            transform.localRotation = Quaternion.Euler(0, 0, roll);
        }
    }
}
