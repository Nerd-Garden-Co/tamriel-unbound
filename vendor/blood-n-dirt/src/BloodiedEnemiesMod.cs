using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using UnityEngine;
using FullSerializer;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using DaggerfallWorkshop.Game.Utility.ModSupport.ModSettings;
using Wenzil.Console;
using DfuModSettings = DaggerfallWorkshop.Game.Utility.ModSupport.ModSettings.ModSettings;

namespace BloodiedEnemies
{
    /// <summary>
    /// Mod entry point: loads the overlay shader and masks and gives every enemy a BloodOverlay as DFU spawns it.
    /// Blood and dirt are separate settings; fighting time per enemy is kept in the save (BloodSaveData).
    /// Masks: BloodMask_Generic for everyone; BloodMask_&lt;enemy id&gt; in the bundle replaces it for that enemy.
    /// </summary>
    public class BloodiedEnemiesMod : MonoBehaviour
    {
        public const string LogPrefix = "[Blood N' Dirt] ";
        const string MaskPrefix = "bloodmask_";
        /// <summary>Shader _Mode values, in modsettings.json order.</summary>
        static readonly string[] Modes = { "tint", "normal", "multiply", "overlay", "softlight", "hardlight", "colour" };

        public static BloodiedEnemiesMod Instance { get; private set; }

        public Material OverlayMaterial { get; private set; }
        public Shader GhostShader { get; private set; }
        public bool Blood = true;
        public bool Dirt = true;

        static Mod mod;
        Texture2D genericMask;
        int genericRows;
        /// <summary>Enemy ids that have their own mask in the bundle, and the ones loaded so far (null = unusable).</summary>
        readonly HashSet<int> customIds = new HashSet<int>();
        readonly Dictionary<int, Texture2D> customMasks = new Dictionary<int, Texture2D>();
        /// <summary>Fighting seconds from the loaded save, by enemy save id, until each enemy takes its own.</summary>
        Dictionary<string, float> savedCombat = new Dictionary<string, float>();

        [Invoke(StateManager.StateTypes.Start, 0)]
        public static void Init(InitParams initParams)
        {
            mod = initParams.Mod;
            GameObject go = new GameObject("BloodiedEnemies");
            DontDestroyOnLoad(go);
            Instance = go.AddComponent<BloodiedEnemiesMod>();
            if (Instance.Load())
            {
                if (mod.HasSettings)
                {
                    mod.LoadSettingsCallback = Instance.ApplySettings;
                    mod.LoadSettings();
                }
                mod.SaveDataInterface = new BloodSaveDataInterface();
                GameManager.OnEnemySpawn += OnEnemySpawn;
                ConsoleCommandsDatabase.RegisterCommand("bloodied",
                    "Bloodied Enemies: nearest enemies' damage, dirt and mask; 'bloodied 60' shows every enemy at 60% damage, 'bloodied dirt 60' at 60% dirt, 'bloodied off' / 'bloodied dirt off' back to real values, 'bloodied mode overlay' / 'bloodied dirtmode multiply' try a blend mode.",
                    "bloodied [percent|off|dirt <percent|off>|mode <m>|dirtmode <m>]   (m: " + string.Join(", ", Modes) + ")", Command);
            }
            mod.IsReady = true;
        }

        bool Load()
        {
            Shader shader = mod.GetAsset<Shader>("BloodOverlay");
            if (shader == null || !shader.isSupported)
            {
                Debug.LogError(LogPrefix + "BloodOverlay shader " + (shader == null ? "missing" : "not supported on this GPU") + "; mod off.");
                return false;
            }
            OverlayMaterial = new Material(shader);
            GhostShader = Shader.Find(MaterialReader._DaggerfallGhostShaderName);
            genericMask = mod.GetAsset<Texture2D>("BloodMask_Generic");
            genericRows = genericMask != null ? BloodRules.MaskRows(genericMask.width, genericMask.height) : 0;
            if (genericRows == 0)
            {
                Debug.LogError(LogPrefix + "BloodMask_Generic missing or not 8 columns of 1:2 cells; mod off.");
                return false;
            }
            foreach (string path in mod.AssetNames)
            {
                string name = Path.GetFileNameWithoutExtension(path).ToLowerInvariant();
                int id;
                if (name.StartsWith(MaskPrefix) &&
                    int.TryParse(name.Substring(MaskPrefix.Length), NumberStyles.Integer, CultureInfo.InvariantCulture, out id))
                    customIds.Add(id);
            }
            Debug.Log(LogPrefix + "Ready: " + genericRows + " generic patterns, own masks for enemy ids [" +
                      string.Join(", ", new List<int>(customIds).ConvertAll(i => i.ToString()).ToArray()) + "].");
            return true;
        }

        void ApplySettings(DfuModSettings settings, ModSettingsChange change)
        {
            // Each key on its own: settings saved by an older version may lack newer ones.
            Blood = Read(delegate { return settings.GetBool("Blood", "Blood"); }, true);
            Dirt = Read(delegate { return settings.GetBool("Dirt", "Dirt"); }, true);
            SetMode("_Mode", Read(delegate { return settings.GetInt("Blood", "BlendMode"); }, 3));
            SetMode("_DirtMode", Read(delegate { return settings.GetInt("Dirt", "BlendMode"); }, 4));
            BloodOverlay.Detail = Mathf.Clamp(Read(delegate { return settings.GetInt("Pixels", "Detail"); }, 3) + 1, 1, 6);
            int bloodOpacity = Mathf.Clamp(Read(delegate { return settings.GetInt("Blood", "Opacity"); }, 85), 0, 100);
            int dirtOpacity = Mathf.Clamp(Read(delegate { return settings.GetInt("Dirt", "Opacity"); }, 50), 0, 100);
            OverlayMaterial.SetFloat("_BloodOpacity", bloodOpacity / 100f);
            OverlayMaterial.SetFloat("_DirtOpacity", dirtOpacity / 100f);
            Debug.Log(LogPrefix + "Blood " + Blood + " (" + bloodOpacity + "%), dirt " + Dirt + " (" + dirtOpacity + "%), pixels " +
                      BloodOverlay.Detail + "x.");
        }

        static T Read<T>(System.Func<T> get, T fallback)
        {
            try
            {
                return get();
            }
            catch (System.Exception)
            {
                return fallback;
            }
        }

        /// <summary>Blend mode of the blood (_Mode) or the dirt (_DirtMode).</summary>
        void SetMode(string property, int mode)
        {
            mode = Mathf.Clamp(mode, 0, Modes.Length - 1);
            OverlayMaterial.SetFloat(property, mode);
            Debug.Log(LogPrefix + (property == "_Mode" ? "Blood" : "Dirt") + " blend mode " + Modes[mode] + ".");
        }

        static int nearFrame = -1;
        static bool near;

        /// <summary>DFU's own "enemies nearby" test (the one that stops resting), worked out at most once a frame.</summary>
        public static bool EnemiesNearPlayer()
        {
            if (nearFrame != Time.frameCount)
            {
                nearFrame = Time.frameCount;
                near = GameManager.Instance.AreEnemiesNearby();
            }
            return near;
        }

        /// <summary>Fighting seconds the loaded save kept for this enemy (0 if none); each is handed out once.</summary>
        public float TakeSavedCombat(ulong loadId)
        {
            float seconds;
            string key = loadId.ToString(CultureInfo.InvariantCulture);
            if (loadId == 0 || !savedCombat.TryGetValue(key, out seconds))
                return 0f;
            savedCombat.Remove(key);
            return seconds;
        }

        public Dictionary<string, float> CaptureCombat()
        {
            Dictionary<string, float> combat = new Dictionary<string, float>();
            foreach (BloodOverlay o in FindObjectsOfType<BloodOverlay>())
                if (o.LoadID != 0 && o.CombatSeconds != 0f)
                    combat[o.LoadID.ToString(CultureInfo.InvariantCulture)] = o.CombatSeconds;
            return combat;
        }

        public void RestoreCombat(Dictionary<string, float> combat)
        {
            savedCombat = combat ?? new Dictionary<string, float>();
            // Enemies that already exist when the save data arrives take theirs now; later ones in Start.
            foreach (BloodOverlay o in FindObjectsOfType<BloodOverlay>())
                if (o.LoadID != 0)
                    o.CombatSeconds = TakeSavedCombat(o.LoadID);
        }

        /// <summary>The enemy's own mask if it has a usable one, else the generic one.</summary>
        public Texture2D MaskFor(int enemyId, out int rows, out bool custom)
        {
            Texture2D own;
            if (customIds.Contains(enemyId) && !customMasks.TryGetValue(enemyId, out own))
            {
                own = mod.GetAsset<Texture2D>(MaskPrefix + enemyId);
                if (own != null && BloodRules.MaskRows(own.width, own.height) == 0)
                {
                    Debug.LogWarning(LogPrefix + "BloodMask_" + enemyId + " is " + own.width + "x" + own.height +
                                     ", not 8 columns of 1:2 cells; using the generic mask.");
                    own = null;
                }
                customMasks[enemyId] = own;
            }
            if (customMasks.TryGetValue(enemyId, out own) && own != null)
            {
                rows = BloodRules.MaskRows(own.width, own.height);
                custom = true;
                return own;
            }
            rows = genericRows;
            custom = false;
            return genericMask;
        }

        static void OnEnemySpawn(GameObject enemy)
        {
            if (enemy != null && enemy.GetComponent<BloodOverlay>() == null)
                enemy.AddComponent<BloodOverlay>();
        }

        static string Command(string[] args)
        {
            if (args.Length > 0)
            {
                float percent;
                if (args[0] == "mode" || args[0] == "dirtmode")
                {
                    int mode = args.Length > 1 ? System.Array.IndexOf(Modes, args[1].ToLowerInvariant().Replace(" ", "")) : -1;
                    if (mode < 0)
                        return "Modes: " + string.Join(", ", Modes) + " (for this session; the mod setting is kept).";
                    Instance.SetMode(args[0] == "mode" ? "_Mode" : "_DirtMode", mode);
                    return (args[0] == "mode" ? "Blood" : "Dirt") + " blend mode " + Modes[mode] + " until the game restarts or the setting changes.";
                }
                if (args[0] == "dirt")
                {
                    float dirtPercent;
                    if (args.Length > 1 && args[1] == "off")
                        BloodOverlay.ForcedDirt = -1f;
                    else if (args.Length > 1 && float.TryParse(args[1], NumberStyles.Float, CultureInfo.InvariantCulture, out dirtPercent))
                        BloodOverlay.ForcedDirt = Mathf.Clamp01(dirtPercent / 100f);
                    else
                        return "Usage: bloodied dirt <percent|off>";
                }
                else if (args[0] == "off")
                    BloodOverlay.ForcedDamage = -1f;
                else if (float.TryParse(args[0], NumberStyles.Float, CultureInfo.InvariantCulture, out percent))
                    BloodOverlay.ForcedDamage = Mathf.Clamp01(percent / 100f);
                else
                    return "Usage: bloodied [percent|off|mode <name>]";
            }
            GameObject player = GameManager.Instance.PlayerObject;
            if (player == null)
                return "No player.";
            Vector3 here = player.transform.position;
            List<BloodOverlay> all = new List<BloodOverlay>(FindObjectsOfType<BloodOverlay>());
            all.Sort((a, b) => (a.transform.position - here).sqrMagnitude.CompareTo((b.transform.position - here).sqrMagnitude));
            StringBuilder text = new StringBuilder();
            text.Append(BloodOverlay.ForcedDamage >= 0f
                ? "Every enemy shown at " + Mathf.RoundToInt(BloodOverlay.ForcedDamage * 100f) + "% damage ('bloodied off' to stop)."
                : "Real health.");
            if (BloodOverlay.ForcedDirt >= 0f)
                text.Append(" Every enemy shown at " + Mathf.RoundToInt(BloodOverlay.ForcedDirt * 100f) + "% dirt.");
            text.Append(" Blood " + (Instance.Blood ? "on" : "off") + ", dirt " + (Instance.Dirt ? "on" : "off") +
                        ". Enemies with an overlay: " + all.Count + ".");
            for (int i = 0; i < all.Count && i < 8; i++)
            {
                BloodOverlay o = all[i];
                text.Append("\n" + o.name + " " + Mathf.RoundToInt((o.transform.position - here).magnitude) + " m: damage " +
                            Mathf.RoundToInt(o.Damage * 100f) + "%, dirt " + Mathf.RoundToInt(o.Dirt * 100f) + "% (" +
                            Mathf.RoundToInt(o.CombatSeconds) + " s fighting), column " + o.Cell + ", row " + o.Row +
                            (o.CustomMask ? ", own mask" : ", generic mask") + (o.Anpc ? ", ANPC" : ""));
            }
            return text.ToString();
        }
    }

    [fsObject("v1")]
    public class BloodSaveData
    {
        /// <summary>Seconds each enemy has spent fighting, by its save id.</summary>
        public Dictionary<string, float> Combat = new Dictionary<string, float>();
    }

    public class BloodSaveDataInterface : IHasModSaveData
    {
        public System.Type SaveDataType
        {
            get { return typeof(BloodSaveData); }
        }

        public object NewSaveData()
        {
            return new BloodSaveData();
        }

        public object GetSaveData()
        {
            BloodSaveData data = new BloodSaveData();
            data.Combat = BloodiedEnemiesMod.Instance.CaptureCombat();
            return data;
        }

        public void RestoreSaveData(object saveData)
        {
            BloodSaveData data = saveData as BloodSaveData;
            BloodiedEnemiesMod.Instance.RestoreCombat(data != null ? data.Combat : null);
        }
    }
}
