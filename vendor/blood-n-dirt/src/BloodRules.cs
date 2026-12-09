using System;

namespace BloodiedEnemies
{
    /// <summary>Unity-free rules (tested by Tools~/test-rules.sh).</summary>
    public static class BloodRules
    {
        public const int Facings = 8;
        /// <summary>Damage never reaches mask white (1.0), so white pixels never bleed.</summary>
        public const float MaxDamage = 0.99f;

        /// <summary>
        /// DFU's facing index (DaggerfallMobileUnit.UpdateOrientation): 0 = enemy faces the camera, 2 = camera on the
        /// enemy's left, 4 = back, 6 = camera on its right. dir = camera minus billboard, forward = billboard parent's.
        /// </summary>
        public static int Facing(double dirX, double dirZ, double forwardX, double forwardZ)
        {
            double dirLength = Math.Sqrt(dirX * dirX + dirZ * dirZ);
            double forwardLength = Math.Sqrt(forwardX * forwardX + forwardZ * forwardZ);
            if (dirLength < 1e-6 || forwardLength < 1e-6)
                return 0;
            double cos = (dirX * forwardX + dirZ * forwardZ) / (dirLength * forwardLength);
            double angle = Math.Acos(Math.Max(-1.0, Math.Min(1.0, cos))) * 180.0 / Math.PI;
            double crossY = dirZ * forwardX - dirX * forwardZ;
            double facingAngle = angle * -(crossY >= 0 ? 1 : -1);   // Mathf.Sign(0) is 1
            int facing = -(int)Math.Round(facingAngle / (360.0 / Facings), MidpointRounding.ToEven);
            return (facing % Facings + Facings) % Facings;
        }

        /// <summary>Mask column: generic masks are also turned by the enemy's own random offset.</summary>
        public static int Cell(int facing, int turn)
        {
            return (facing + turn) % Facings;
        }

        public static float Damage(int currentHealth, int maxHealth)
        {
            if (maxHealth <= 0)
                return 0f;
            return Math.Max(0f, Math.Min(MaxDamage, 1f - (float)currentHealth / maxHealth));
        }

        /// <summary>
        /// Bloodless enemies whose blood splash is still red: Gargoyle 22 and Fire 35, Iron 36 and Ice Atronach 38;
        /// Daggerfall Enemy Expansion's Iron Golem 270, Will-o'-wisp 283, Ice Golem 284 and Stone Golem 286.
        /// </summary>
        static readonly int[] NoBlood = { 22, 35, 36, 38, 270, 283, 284, 286 };

        /// <summary>
        /// DFU's blood splash 2 means dust or ectoplasm (skeletons, ghosts, mummies, liches; Daggerfall Enemy
        /// Expansion's NoBlood enemies get it too); stone, fire, ice, iron and light do not bleed either.
        /// </summary>
        public static bool Bleeds(int enemyId, int bloodIndex)
        {
            return bloodIndex != 2 && Array.IndexOf(NoBlood, enemyId) < 0;
        }

        /// <summary>Seconds of fighting that take an enemy from its starting dirt to fully dirty.</summary>
        public const float CombatSecondsToFull = 90f;

        /// <summary>Class enemies (people) start cleaner than monsters.</summary>
        public static bool IsHuman(int enemyId, bool humanAffinity)
        {
            return enemyId >= 128 || humanAffinity;
        }

        /// <summary>Dirt an enemy already has when met: people 0-0.25, monsters 0.1-0.5, 0.2 more in dungeons.</summary>
        public static float StartDirt(ulong seed, bool human, bool inDungeon)
        {
            double roll = (Mix(seed ^ 0xD1B54A32D192ED03UL) >> 11) / (double)(1UL << 53);
            double dirt = human ? roll * 0.25 : 0.1 + roll * 0.4;
            return (float)Math.Min(0.7, dirt + (inDungeon ? 0.2 : 0.0));
        }

        /// <summary>Game seconds out of battle before an ally starts getting cleaner (2 game minutes).</summary>
        public const float CleanAfterGameSeconds = 120f;
        /// <summary>Game seconds out of battle that take an ally from filthy to clean (2 game hours).</summary>
        public const float CleanGameSecondsToFull = 7200f;

        /// <summary>
        /// An ally's fighting seconds after cleaning for that many game seconds; negative below its starting dirt, down to
        /// spotless.
        /// </summary>
        public static float Clean(float combatSeconds, float startDirt, float gameSeconds)
        {
            float cleaned = combatSeconds - Math.Max(0f, gameSeconds) * CombatSecondsToFull / CleanGameSecondsToFull;
            return Math.Max(-startDirt * CombatSecondsToFull, Math.Min(combatSeconds, cleaned));
        }

        /// <summary>Starting dirt plus fighting time, in steps of 1/50 so the shader is updated only now and then.</summary>
        public static float Dirt(float startDirt, float combatSeconds)
        {
            double dirt = Math.Max(0.0, Math.Min(1.0, startDirt + combatSeconds / CombatSecondsToFull));
            return (float)(Math.Round(dirt * 50.0) / 50.0);
        }

        /// <summary>Bob step in sprite pixels for an animation-frame count: 0, up, 0, down, repeating.</summary>
        public static int Bob(int phase)
        {
            int[] steps = { 0, 1, 0, -1 };
            return steps[(phase % 4 + 4) % 4];
        }

        /// <summary>Pattern rows in a mask: 8 columns, each cell twice as tall as wide. 0 = wrong size.</summary>
        public static int MaskRows(int width, int height)
        {
            int cellWidth = width / Facings;
            if (cellWidth <= 0 || width % Facings != 0 || height <= 0 || height % (cellWidth * 2) != 0)
                return 0;
            return height / (cellWidth * 2);
        }

        /// <summary>SplitMix64: neighbouring save ids give unrelated patterns.</summary>
        public static ulong Mix(ulong x)
        {
            x += 0x9E3779B97F4A7C15UL;
            x = (x ^ (x >> 30)) * 0xBF58476D1CE4E5B9UL;
            x = (x ^ (x >> 27)) * 0x94D049BB133111EBUL;
            return x ^ (x >> 31);
        }

        public static void Pick(ulong seed, int rows, bool turnable, out int row, out int turn)
        {
            ulong mixed = Mix(seed);
            row = rows > 0 ? (int)(mixed % (ulong)rows) : 0;
            turn = turnable ? (int)((mixed >> 32) % Facings) : 0;
        }
    }
}
