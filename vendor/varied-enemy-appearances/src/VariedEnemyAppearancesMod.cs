using System;
using System.Collections.Generic;
using System.Text;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Utility;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using DaggerfallWorkshop.Game.Utility.ModSupport.ModSettings;
using Wenzil.Console;
using DfuModSettings = DaggerfallWorkshop.Game.Utility.ModSupport.ModSettings.ModSettings;

namespace VariedEnemyAppearances
{
    /// <summary>
    /// Mod entry point: reads the settings and gives every enemy (and, when turned on, every townsperson) a
    /// VariedAppearance as DFU creates them. Settings apply to enemies and townspeople created after a change.
    /// </summary>
    public class VariedEnemyAppearancesMod : MonoBehaviour
    {
        public const string LogPrefix = "[VariedEnemyAppearances] ";

        public static VariedEnemyAppearancesMod Instance { get; private set; }

        public bool MonsterSize = true;
        public int MonsterSizePercent = 30;
        public bool HumanHeight = true;
        public int HumanHeightPercent = 15;
        public bool Width = true;
        public int WidthPercent = 10;
        public bool Colours = true;
        public int TintPercent = 25;
        public bool TintAnimals = true;
        public bool TintBeasts = true;
        public bool TintHumanoidEnemies = true;
        public bool TintHumanEnemies = true;
        public bool TintTownspeople;
        public bool TintNpcFlats = true;
        public bool Brightness = true;
        public int BrightnessPercent = 30;
        public bool Townspeople;
        public bool NpcFlats;
        public bool HueVariation;
        public int HueColour = 5;
        public int HueRangeDegrees = 30;
        public int HueShiftDegrees = 180;
        public Shader HueShader { get; private set; }
        public Shader HueStandardShader { get; private set; }

        static Mod mod;

        [Invoke(StateManager.StateTypes.Start, 0)]
        public static void Init(InitParams initParams)
        {
            mod = initParams.Mod;
            GameObject go = new GameObject("VariedEnemyAppearances");
            DontDestroyOnLoad(go);
            Instance = go.AddComponent<VariedEnemyAppearancesMod>();
            Instance.HueShader = mod.GetAsset<Shader>("VariedBillboard");
            Instance.HueStandardShader = mod.GetAsset<Shader>("VariedStandardBillboard");
            if (mod.HasSettings)
            {
                mod.LoadSettingsCallback = Instance.ApplySettings;
                mod.LoadSettings();
            }
            GameManager.OnEnemySpawn += OnEnemySpawn;
            PopulationManager.OnMobileNPCCreate += OnMobileNPCCreate;
            ConsoleCommandsDatabase.RegisterCommand("varied_appearances",
                "Varied Enemy Appearances: settings, and the size and colour of the nearest varied enemies.", "varied_appearances", InfoCommand);
            mod.IsReady = true;
        }

        static void OnEnemySpawn(GameObject enemy)
        {
            VariedEnemyAppearancesMod m = Instance;
            if (enemy != null && (m.MonsterSize || m.HumanHeight || m.Width || m.Colours || m.Brightness || m.HueVariation) && enemy.GetComponent<VariedAppearance>() == null)
                enemy.AddComponent<VariedAppearance>();
        }

        static void OnMobileNPCCreate(PopulationManager.PoolItem poolItem)
        {
            // Pool items are created inactive, so OnEnable (the roll) runs after Townsperson is set.
            if (Instance.Townspeople && poolItem.npc != null && poolItem.npc.GetComponent<VariedAppearance>() == null)
                poolItem.npc.gameObject.AddComponent<VariedAppearance>().Townsperson = true;
        }

        void Start()
        {
            InvokeRepeating("FindNpcFlats", 0f, 1f);
        }

        void FindNpcFlats()
        {
            if (!NpcFlats)
                return;
            // The cache also catches quest NPCs created after entering an interior.
            foreach (GameObject npc in ActiveGameObjectDatabase.GetActiveStaticNPCObjects())
                if (npc.GetComponent<DaggerfallBillboard>() != null && npc.GetComponent<VariedAppearance>() == null)
                    npc.AddComponent<VariedAppearance>();
        }

        void ApplySettings(DfuModSettings settings, ModSettingsChange change)
        {
            // Each key on its own: settings saved by an older version may lack newer ones.
            MonsterSize = Read(delegate { return settings.GetBool("Enemies", "MonsterSize"); }, true);
            MonsterSizePercent = Mathf.Clamp(Read(delegate { return settings.GetInt("Enemies", "MonsterSizePercent"); }, 30), 0, VariationRules.MaxScalePercent);
            HumanHeight = Read(delegate { return settings.GetBool("Enemies", "HumanHeight"); }, true);
            HumanHeightPercent = Mathf.Clamp(Read(delegate { return settings.GetInt("Enemies", "HumanHeightPercent"); }, 15), 0, VariationRules.MaxScalePercent);
            Width = Read(delegate { return settings.GetBool("Enemies", "Width"); }, true);
            WidthPercent = Mathf.Clamp(Read(delegate { return settings.GetInt("Enemies", "WidthPercent"); }, 10), 0, VariationRules.MaxScalePercent);
            Colours = Read(delegate { return settings.GetBool("Enemies", "Colours"); }, true);
            TintPercent = Mathf.Clamp(Read(delegate { return settings.GetInt("Enemies", "TintPercent"); }, 25), 0, 40);
            TintAnimals = Read(delegate { return settings.GetBool("TintGroups", "Animals"); }, true);
            TintBeasts = Read(delegate { return settings.GetBool("TintGroups", "Beasts"); }, true);
            TintHumanoidEnemies = Read(delegate { return settings.GetBool("TintGroups", "HumanoidEnemies"); }, true);
            TintHumanEnemies = Read(delegate { return settings.GetBool("TintGroups", "HumanEnemies"); }, true);
            TintTownspeople = Read(delegate { return settings.GetBool("TintGroups", "Townspeople"); }, false);
            TintNpcFlats = Read(delegate { return settings.GetBool("TintGroups", "NpcFlats"); }, true);
            Brightness = Read(delegate { return settings.GetBool("Enemies", "Brightness"); }, true);
            BrightnessPercent = Mathf.Clamp(Read(delegate { return settings.GetInt("Enemies", "BrightnessPercent"); }, 30), 0, 100);
            Townspeople = Read(delegate { return settings.GetBool("Townspeople", "Townspeople"); }, false);
            NpcFlats = Read(delegate { return settings.GetBool("NpcFlats", "Enabled"); }, false);
            HueVariation = Read(delegate { return settings.GetBool("SelectiveHue", "Enabled"); }, false);
            HueColour = Mathf.Clamp(Read(delegate { return settings.GetInt("SelectiveHue", "Colour"); }, 5), 0, 6);
            HueRangeDegrees = Mathf.Clamp(Read(delegate { return settings.GetInt("SelectiveHue", "RangeDegrees"); }, 30), 1, 90);
            HueShiftDegrees = Mathf.Clamp(Read(delegate { return settings.GetInt("SelectiveHue", "ShiftDegrees"); }, 180), 0, 180);
            if (HueVariation && (HueShader == null || !HueShader.isSupported))
            {
                Debug.LogWarning(LogPrefix + "Selective hue shader unavailable; selective hue disabled.");
                HueVariation = false;
            }
            Debug.Log(LogPrefix + "Settings: size " + MonsterSize + " (" + MonsterSizePercent + "%), humanoid height " +
                      HumanHeight + " (" + HumanHeightPercent + "%), width " + Width + " (" + WidthPercent + "%), multiply tint " +
                      Colours + " (" + TintPercent + "%), darkening " + Brightness + " (" + BrightnessPercent + "%), townspeople " + Townspeople +
                      ", NPC flats " + NpcFlats + ", selective hue " + HueVariation + ". Tint groups: " + TintGroupsInfo() + ".");
        }

        public bool TintEnabled(string group)
        {
            if (!Colours)
                return false;
            switch (group)
            {
                case "Animals": return TintAnimals;
                case "Beasts": return TintBeasts;
                case "HumanoidEnemies": return TintHumanoidEnemies;
                case "HumanEnemies": return TintHumanEnemies;
                case "Townspeople": return TintTownspeople;
                case "NpcFlats": return NpcFlats && TintNpcFlats;
                default: return false;
            }
        }

        string TintGroupsInfo()
        {
            return "animals " + TintAnimals + ", beasts " + TintBeasts + ", humanoid enemies " + TintHumanoidEnemies +
                   ", human enemies " + TintHumanEnemies + ", townspeople " + TintTownspeople + ", NPC flats " + TintNpcFlats;
        }

        /// <summary>Settings, then the 8 nearest: given scale and tint, and what their renderer really has.</summary>
        static string InfoCommand(string[] args)
        {
            VariedEnemyAppearancesMod m = Instance;
            GameObject player = GameManager.Instance.PlayerObject;
            if (m == null || player == null)
                return "Varied Enemy Appearances is not running.";
            Vector3 here = player.transform.position;
            List<VariedAppearance> all = new List<VariedAppearance>(FindObjectsOfType<VariedAppearance>());
            all.Sort(delegate (VariedAppearance a, VariedAppearance b)
            {
                return (a.transform.position - here).sqrMagnitude.CompareTo((b.transform.position - here).sqrMagnitude);
            });
            StringBuilder text = new StringBuilder();
            text.Append("Size " + m.MonsterSize + " (" + m.MonsterSizePercent + "%), humanoid height " + m.HumanHeight +
                        " (" + m.HumanHeightPercent + "%), width " + m.Width + " (" + m.WidthPercent + "%), multiply tint " +
                        m.Colours + " (" + m.TintPercent + "%), darkening " + m.Brightness + " (" + m.BrightnessPercent +
                        "%), townspeople " + m.Townspeople + ", NPC flats " + m.NpcFlats + ", selective hue " + m.HueVariation +
                        " (colour " + m.HueColour + ", range " + m.HueRangeDegrees + ", shift " + m.HueShiftDegrees +
                        " degrees). Tint groups: " + m.TintGroupsInfo() + ". Varied: " + all.Count + ".");
            MaterialPropertyBlock block = new MaterialPropertyBlock();
            for (int i = 0; i < all.Count && i < 8; i++)
            {
                VariedAppearance v = all[i];
                string shown = "not tinted";
                if (v.Billboard != null)
                {
                    v.Billboard.GetPropertyBlock(block);
                    Material material = v.Billboard.sharedMaterial;
                    shown = "renderer " + Rgb(block.GetColor("_Color")) + ", shader " +
                            (material != null && material.shader != null ? material.shader.name : "none");
                }
                text.Append("\n" + v.name + " " + Mathf.RoundToInt((v.transform.position - here).magnitude) + " m: scale " +
                            v.Scale.x.ToString("F2") + " x " + v.Scale.y.ToString("F2") + ", tint " + Rgb(v.Tint) + ", " + shown);
            }
            return text.ToString();
        }

        static string Rgb(Color c)
        {
            return "(" + c.r.ToString("F2") + ", " + c.g.ToString("F2") + ", " + c.b.ToString("F2") + ")";
        }

        static T Read<T>(Func<T> get, T fallback)
        {
            try
            {
                return get();
            }
            catch (Exception)
            {
                return fallback;
            }
        }
    }
}
