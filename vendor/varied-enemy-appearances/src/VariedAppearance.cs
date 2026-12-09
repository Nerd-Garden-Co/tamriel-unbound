using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;

namespace VariedEnemyAppearances
{
    /// <summary>
    /// Gives one enemy or townsperson a size and colour of its own. The billboard is moved under a scaled pivot, so
    /// DFU keeps animating and sizing it as usual and its collider is untouched; the pivot is lifted so the feet stay on
    /// the ground. Static flats resize their mesh instead, keeping their interaction collider unchanged.
    /// </summary>
    public class VariedAppearance : MonoBehaviour
    {
        /// <summary>A townsperson re-rolls each time the street population reuses it; an enemy rolls once.</summary>
        public bool Townsperson;

        MobileUnit unit;
        MobilePersonAsset person;
        Transform pivot;
        float liftedFor = -1f;
        static MaterialPropertyBlock block;
        Material hueMaterial;
        Material sourceMaterial;
        Mesh flatMesh;
        Mesh sourceMesh;
        Vector4 hue;

        /// <summary>The scale and colour multiplier this one was given, and its billboard (varied_appearances).</summary>
        public Vector3 Scale = Vector3.one;
        public Color Tint = Color.white;
        public Renderer Billboard;

        void Start()
        {
            if (Townsperson)
                return;
            VariedEnemyAppearancesMod mod = VariedEnemyAppearancesMod.Instance;
            StaticNPC npc = GetComponent<StaticNPC>();
            if (npc != null)
            {
                SetupFlat(mod, npc);
                return;
            }
            DaggerfallEnemy enemy = GetComponent<DaggerfallEnemy>();
            unit = enemy != null ? enemy.MobileUnit : null;
            MeshFilter billboard = unit != null ? unit.GetComponent<MeshFilter>() : null;
            // ANPCs have authored heights; other mods' 3D enemies are not billboards.
            if (mod == null || unit == null || !unit.IsSetup || IsAnpc(gameObject) || unit.GetComponent<MeshRenderer>() == null ||
                billboard == null || billboard.sharedMesh == null || billboard.sharedMesh.vertexCount != 4 ||
                billboard.sharedMesh.bounds.size.z != 0f)
            {
                Destroy(this);
                return;
            }

            // All rolls always happen, so switching one effect off does not reroll the others.
            System.Random random = new System.Random(enemy.LoadID != 0
                ? VariationRules.Seed(enemy.LoadID) : UnityEngine.Random.Range(int.MinValue, int.MaxValue));
            bool humanoid = VariationRules.IsHumanoid(unit.Enemy.ID, unit.Enemy.Affinity == MobileAffinity.Human);
            bool tintEnabled = mod.TintEnabled(VariationRules.TintGroup(unit.Enemy.ID,
                unit.Enemy.Affinity == MobileAffinity.Human, unit.Enemy.Affinity == MobileAffinity.Animal, unit.Enemy.MaleTexture));
            double sizeRoll = random.NextDouble();
            float[] tint = VariationRules.Tint(random, tintEnabled ? mod.TintPercent : 0, mod.Brightness ? mod.BrightnessPercent : 0);
            float size = !humanoid && mod.MonsterSize ? VariationRules.Factor(sizeRoll, mod.MonsterSizePercent) : 1f;
            float height = humanoid && mod.HumanHeight ? VariationRules.Factor(sizeRoll, mod.HumanHeightPercent) : size;
            float width = VariationRules.Factor(random.NextDouble(), mod.Width ? mod.WidthPercent : 0) * size;

            if ((humanoid ? mod.HumanHeight : mod.MonsterSize) || mod.Width)
            {
                // Equal X/Z scales keep the width steady as the billboard rotates to face the camera.
                Resize(unit.transform, new Vector3(width, height, width));
            }
            if (tintEnabled || mod.Brightness)
                Recolour(unit.GetComponent<MeshRenderer>(), tint);
            SetHue(unit.GetComponent<MeshRenderer>(), random, mod.HueVariation);
            if (pivot == null && hue.w == 0)
                enabled = false;
        }

        void SetupFlat(VariedEnemyAppearancesMod mod, StaticNPC npc)
        {
            MeshFilter filter = GetComponent<MeshFilter>();
            DaggerfallBillboard flat = GetComponent<DaggerfallBillboard>();
            MeshRenderer renderer = GetComponent<MeshRenderer>();
            if (mod == null || !mod.NpcFlats || flat == null || renderer == null || IsAnpc(gameObject) ||
                filter == null || filter.sharedMesh == null || filter.sharedMesh.vertexCount != 4 ||
                filter.sharedMesh.bounds.size.z != 0f)
            {
                Destroy(this);
                return;
            }
            StaticNPC.NPCData data = npc.Data;
            System.Random random = new System.Random(VariationRules.Seed(
                ((ulong)(uint)data.hash << 32) | (uint)data.nameSeed) ^ data.mapID ^ data.buildingKey);
            float height = VariationRules.Factor(random.NextDouble(), mod.HumanHeight ? mod.HumanHeightPercent : 0);
            float[] tint = VariationRules.Tint(random, mod.TintEnabled("NpcFlats") ? mod.TintPercent : 0,
                mod.Brightness ? mod.BrightnessPercent : 0);
            float width = VariationRules.Factor(random.NextDouble(), mod.Width ? mod.WidthPercent : 0);
            Scale = new Vector3(width, height, width);
            if (Scale != Vector3.one)
            {
                sourceMesh = filter.sharedMesh;
                flatMesh = Instantiate(sourceMesh);
                Vector3[] vertices = flatMesh.vertices;
                float bottom = flatMesh.bounds.min.y;
                for (int i = 0; i < vertices.Length; i++)
                {
                    vertices[i].x *= width;
                    vertices[i].y = bottom + (vertices[i].y - bottom) * height;
                }
                flatMesh.vertices = vertices;
                flatMesh.RecalculateBounds();
                filter.sharedMesh = flatMesh;
            }
            Recolour(renderer, tint);
            SetHue(renderer, random, mod.HueVariation);
            enabled = hue.w != 0;
        }

        void OnEnable()
        {
            if (!Townsperson)
                return;
            VariedEnemyAppearancesMod mod = VariedEnemyAppearancesMod.Instance;
            MobilePersonNPC npc = GetComponent<MobilePersonNPC>();
            person = npc != null ? npc.Asset : null;
            if (mod == null || person == null)
                return;
            System.Random random = new System.Random(UnityEngine.Random.Range(int.MinValue, int.MaxValue));
            float height = VariationRules.Factor(random.NextDouble(), mod.Townspeople && mod.HumanHeight ? mod.HumanHeightPercent : 0);
            float[] tint = VariationRules.Tint(random, mod.Townspeople && mod.TintEnabled("Townspeople") ? mod.TintPercent : 0,
                                                       mod.Townspeople && mod.Brightness ? mod.BrightnessPercent : 0);
            float width = VariationRules.Factor(random.NextDouble(), mod.Townspeople && mod.Width ? mod.WidthPercent : 0);
            Resize(person.transform, new Vector3(width, height, width));
            Recolour(person.GetComponent<MeshRenderer>(), tint);
            SetHue(person.GetComponent<MeshRenderer>(), random, mod.Townspeople && mod.HueVariation);
        }

        void LateUpdate()
        {
            EnsureHueMaterial();
            if (pivot == null)
                return;
            // Size changes when a Daedra Seducer transforms or a townsperson is given a new outfit.
            float height = unit != null ? unit.GetSize().y : person != null ? person.GetSize().y : 0f;
            if (height == liftedFor)
                return;
            liftedFor = height;
            pivot.localPosition = new Vector3(0f, VariationRules.FeetLift(height, pivot.localScale.y), 0f);
        }

        void SetHue(Renderer renderer, System.Random random, bool apply)
        {
            VariedEnemyAppearancesMod mod = VariedEnemyAppearancesMod.Instance;
            hue = new Vector4(VariationRules.TargetHue(mod.HueColour), mod.HueRangeDegrees / 360f,
                VariationRules.HueShift(random.NextDouble(), mod.HueShiftDegrees), apply && mod.HueShiftDegrees > 0 ? 1f : 0f);
            if (renderer == null)
                return;
            Billboard = renderer;
            if (block == null)
                block = new MaterialPropertyBlock();
            renderer.GetPropertyBlock(block);
            if (hue.w == 0 && block.GetVector("_SelectiveHue").w == 0)
                return;
            block.SetVector("_SelectiveHue", hue);
            renderer.SetPropertyBlock(block);
            EnsureHueMaterial();
        }

        void EnsureHueMaterial()
        {
            if (hue.w == 0 || Billboard == null)
                return;
            Material material = Billboard.sharedMaterial;
            VariedEnemyAppearancesMod mod = VariedEnemyAppearancesMod.Instance;
            if (material == null || material.shader == null || material.shader == mod.HueShader || material.shader == mod.HueStandardShader)
                return;
            Shader shader = material.shader.name == "Daggerfall/Billboard" ? mod.HueShader :
                material.shader.name == "Standard" && material.GetFloat("_Mode") == 1f ? mod.HueStandardShader : null;
            // shortcut: preserve ghost and custom shaders; add a matching variant when support is needed.
            if (shader == null || !shader.isSupported)
                return;
            if (material != hueMaterial)
            {
                if (hueMaterial != null)
                    Destroy(hueMaterial);
                sourceMaterial = material;
                hueMaterial = new Material(material);
                Billboard.sharedMaterial = hueMaterial;
            }
            hueMaterial.shader = shader;
        }

        void OnDestroy()
        {
            if (hueMaterial != null)
            {
                if (Billboard != null && Billboard.sharedMaterial == hueMaterial)
                    Billboard.sharedMaterial = sourceMaterial;
                Destroy(hueMaterial);
            }
            if (flatMesh != null)
            {
                MeshFilter filter = GetComponent<MeshFilter>();
                if (filter != null && filter.sharedMesh == flatMesh)
                    filter.sharedMesh = sourceMesh;
                Destroy(flatMesh);
            }
        }

        void Resize(Transform billboard, Vector3 scale)
        {
            if (pivot == null)
            {
                pivot = new GameObject("VariedAppearance").transform;
                pivot.SetParent(billboard.parent, false);
                billboard.SetParent(pivot, false);
            }
            pivot.localScale = scale;
            Scale = scale;
            liftedFor = -1f;
            LateUpdate();
        }

        void Recolour(Renderer renderer, float[] rgb)
        {
            if (renderer == null)
                return;
            // DFU leaves _Color at its white default in the billboard and ghost shaders, so this is the whole tint.
            // A block outlives the material swaps of a townsperson's new outfit; shaders without _Color ignore it.
            if (block == null)
                block = new MaterialPropertyBlock();
            renderer.GetPropertyBlock(block);
            Tint = new Color(rgb[0], rgb[1], rgb[2], 1f);
            Billboard = renderer;
            block.SetColor("_Color", Tint);
            renderer.SetPropertyBlock(block);
        }

        /// <summary>An Advanced NPC (its own brain or voice component).</summary>
        static bool IsAnpc(GameObject go)
        {
            foreach (MonoBehaviour b in go.GetComponents<MonoBehaviour>())
            {
                if (b == null)
                    continue;
                string name = b.GetType().Name;
                if (name == "NpcVoice" || name == "NpcBrain")
                    return true;
            }
            return false;
        }
    }
}
