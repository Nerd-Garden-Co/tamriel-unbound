using System;

namespace VariedEnemyAppearances
{
    /// <summary>The numbers behind each variation, free of Unity so Tools~/test-rules.sh can test them.</summary>
    public static class VariationRules
    {
        /// <summary>Vanilla class enemies (mage .. knight, guards) start at this id.</summary>
        public const int FirstClassId = 128;
        public const int MaxScalePercent = 75;
        static readonly int[] TargetHueDegrees = { 0, 30, 60, 120, 180, 240, 280 };

        public static float TargetHue(int colour)
        {
            return TargetHueDegrees[Math.Max(0, Math.Min(colour, TargetHueDegrees.Length - 1))] / 360f;
        }

        public static float HueShift(double roll, int degrees)
        {
            return (float)((roll * 2.0 - 1.0) * degrees / 360.0);
        }

        static readonly int[] HumanoidIds = { 1, 2, 7, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23,
                                             24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 35, 36, 37, 38 };

        // DEE 1.3.4 humanoid sprites, including undead, daedra and golems whose affinity is not Human.
        static readonly int[] EnemyExpansionHumanoidTextures = { 1600, 1602, 1601, 1607, 1611, 1606, 1605, 1604,
            1628, 1629, 1618, 1622, 1623, 1609, 1627, 1626, 1621, 1619, 1625, 1708, 1631, 1630, 1703, 1640 };

        /// <summary>Tint groups are independent of the existing height/size classification.</summary>
        public static string TintGroup(int enemyId, bool humanAffinity, bool animalAffinity, int maleTexture)
        {
            if (humanAffinity || enemyId >= FirstClassId && enemyId <= 146)
                return "HumanEnemies";
            if (IsHumanoid(enemyId, false) || enemyId >= 256 && enemyId <= 290 &&
                Array.IndexOf(EnemyExpansionHumanoidTextures, maleTexture) >= 0)
                return "HumanoidEnemies";
            if (animalAffinity || enemyId == 11) // Slaughterfish has Water affinity.
                return "Animals";
            return "Beasts";
        }

        /// <summary>Class enemies, upright humanoid monsters, and mod-added enemies with human affinity.</summary>
        public static bool IsHumanoid(int enemyId, bool humanAffinity)
        {
            return humanAffinity || enemyId >= FirstClassId && enemyId <= 146 || Array.IndexOf(HumanoidIds, enemyId) >= 0;
        }

        /// <summary>A factor between 1 - percent/100 and 1 + percent/100 for a roll in [0, 1).</summary>
        public static float Factor(double roll, int percent)
        {
            return (float)(1.0 + (roll * 2.0 - 1.0) * percent / 100.0);
        }

        /// <summary>
        /// How far to lift a billboard of this height when it is scaled by this factor about its centre, so its feet
        /// stay where they were.
        /// </summary>
        public static float FeetLift(float height, float scale)
        {
            return (scale - 1f) * height * 0.5f;
        }

        /// <summary>A seed from an enemy's save id, so the same enemy looks the same after loading a save.</summary>
        public static int Seed(ulong loadId)
        {
            // Mixed (SplitMix64): System.Random's first rolls barely differ for nearby seeds, and a dungeon's enemy
            // ids are nearby file offsets, so unmixed every monster there rolled about the same size and colour.
            unchecked
            {
                ulong z = loadId + 0x9E3779B97F4A7C15UL;
                z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9UL;
                z = (z ^ (z >> 27)) * 0x94D049BB133111EBUL;
                z ^= z >> 31;
                return (int)(z ^ (z >> 32));
            }
        }

        /// <summary>Tint hues run from red (0 degrees) through orange, yellow, green and blue to blue-violet (260).</summary>
        public const double LastHueDegrees = 260;

        /// <summary>
        /// A hue in [0, 1) for a roll in [0, 1). Violet, magenta and pink are left out: as gentle multiply tints they
        /// read as lavender or pink, which looks wrong on people and beasts.
        /// </summary>
        public static double Hue(double roll)
        {
            return roll * LastHueDegrees / 360.0;
        }

        /// <summary>
        /// Multiply-only tint at 30-100% of tintPercent strength, with an independent random darkening amount.
        /// </summary>
        public static float[] Tint(Random random, int tintPercent, int brightnessPercent)
        {
            double hue = Hue(random.NextDouble());
            double amount = tintPercent / 100.0 * (0.3 + 0.7 * random.NextDouble());
            double brightness = 1.0 - random.NextDouble() * brightnessPercent / 100.0;
            float[] rgb = new float[3];
            for (int i = 0; i < 3; i++)
                rgb[i] = (float)(brightness * (1.0 - amount + amount * HueChannel(hue, i)));
            return rgb;
        }

        /// <summary>Channel (0 red, 1 green, 2 blue) of the fully saturated colour of a hue in [0, 1).</summary>
        public static double HueChannel(double hue, int channel)
        {
            double k = ((channel == 0 ? 5 : channel == 1 ? 3 : 1) + hue * 6.0) % 6.0;
            return 1.0 - Math.Max(0.0, Math.Min(Math.Min(k, 4.0 - k), 1.0));
        }
    }
}
