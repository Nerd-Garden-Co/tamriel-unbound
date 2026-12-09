using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;

namespace BloodiedEnemies
{
    /// <summary>
    /// Shows one enemy's wounds and dirt: a second renderer on the quad that draws the enemy (same mesh, so frame and
    /// UV changes carry over) with BloodOverlay.shader. That quad is DFU's billboard, or an Advanced NPC's own
    /// "AnpcSprite" quad, which picks its frame by texture offset and scale. Updates the property block only when damage,
    /// dirt, facing or frame change. Dirt = a starting amount rolled from the save id plus seconds spent fighting.
    /// </summary>
    public class BloodOverlay : MonoBehaviour
    {
        /// <summary>Console test value (0..1) for every enemy; below 0 = real health.</summary>
        public static float ForcedDamage = -1f;
        /// <summary>Console test value (0..1) for every enemy's dirt; below 0 = real dirt.</summary>
        public static float ForcedDirt = -1f;

        const string AnpcQuadName = "AnpcSprite";
        const int CheckEveryFrames = 20;
        /// <summary>Blood and dirt pixels per sprite pixel, each way (setting Pixels, 1 to 4): still pixel-sharp.</summary>
        public static float Detail = 2f;

        DaggerfallEntityBehaviour entity;
        MobileUnit unit;
        /// <summary>The renderer that draws the enemy now: DFU's billboard or an ANPC's own quad.</summary>
        MeshRenderer target;
        MeshFilter targetMesh;
        MeshRenderer overlay;
        MeshFilter overlayMesh;
        MaterialPropertyBlock block;
        readonly List<Vector2> uvs = new List<Vector2>(4);
        Texture lastTexture;
        Vector4 lastPixels;
        Vector4 lastSt;
        float lastSign;
        float lastBob;
        Vector2 lastUv0;
        Vector3 lastPosition;
        float movingUntil;
        int bobPhase;
        bool flying;
        /// <summary>Walking speed (m/s) above which the overlay bobs with the walk animation.</summary>
        const float MovingSpeed = 0.5f;
        float lastDamage = -1f;
        float lastDirt = -1f;
        int lastCell = -1;
        EnemySenses senses;
        bool bleeds;
        float startDirt;
        int checkOffset;
        float lastCheck = -1f;
        double lastCheckGame;
        double lastFightGame;
        Texture2D mask;
        int rows;
        int turn;

        /// <summary>State for the bloodied console command.</summary>
        public float Damage { get; private set; }
        public float Dirt { get; private set; }
        /// <summary>Seconds this enemy has spent fighting or chasing; saved with the game.</summary>
        public float CombatSeconds { get; set; }
        public ulong LoadID { get; private set; }
        public int Cell { get; private set; }
        public int Row { get; private set; }
        public bool CustomMask { get; private set; }
        public bool Anpc { get; private set; }
        /// <summary>Current up/down shift of the wounds and dirt, in quad heights.</summary>
        public float Bob { get; private set; }

        void Start()
        {
            BloodiedEnemiesMod mod = BloodiedEnemiesMod.Instance;
            DaggerfallEnemy enemy = GetComponent<DaggerfallEnemy>();
            unit = enemy != null ? enemy.MobileUnit : null;
            entity = GetComponent<DaggerfallEntityBehaviour>();
            MeshFilter billboard = unit != null ? unit.GetComponent<MeshFilter>() : null;
            // Other mods' 3D enemies are not billboards. Bloodless enemies still get dirty.
            if (mod == null || unit == null || !unit.IsSetup || entity == null || unit.GetComponent<MeshRenderer>() == null ||
                billboard == null || billboard.sharedMesh == null || billboard.sharedMesh.vertexCount != 4 ||
                billboard.sharedMesh.bounds.size.z != 0f)
            {
                Destroy(this);
                return;
            }
            bool custom;
            mask = mod.MaskFor(unit.Enemy.ID, out rows, out custom);
            if (mask == null)
            {
                Destroy(this);
                return;
            }

            // Seeded by the save id: a reloaded enemy keeps its wounds. Per-enemy masks are drawn for each facing,
            // so only generic ones are turned.
            int row;
            LoadID = enemy.LoadID;
            ulong seed = LoadID != 0 ? LoadID : (ulong)Random.Range(int.MinValue, int.MaxValue);
            BloodRules.Pick(seed, rows, !custom, out row, out turn);
            Row = row;
            CustomMask = custom;
            bleeds = BloodRules.Bleeds(unit.Enemy.ID, unit.Enemy.BloodIndex);
            flying = unit.Enemy.Behaviour == MobileBehaviour.Flying;
            lastPosition = transform.position;
            bool human = BloodRules.IsHuman(unit.Enemy.ID, unit.Enemy.Affinity == MobileAffinity.Human);
            startDirt = BloodRules.StartDirt(seed, human, GameManager.Instance.IsPlayerInsideDungeon);
            CombatSeconds = mod.TakeSavedCombat(LoadID);
            senses = GetComponent<EnemySenses>();
            checkOffset = (int)(seed % CheckEveryFrames);

            GameObject go = new GameObject("BloodOverlay");
            overlayMesh = go.AddComponent<MeshFilter>();
            overlay = go.AddComponent<MeshRenderer>();
            overlay.sharedMaterial = mod.OverlayMaterial;
            overlay.shadowCastingMode = ShadowCastingMode.Off;
            overlay.receiveShadows = false;
            overlay.lightProbeUsage = LightProbeUsage.Off;
            overlay.reflectionProbeUsage = ReflectionProbeUsage.Off;
            overlay.enabled = false;
            block = new MaterialPropertyBlock();
            Retarget();
        }

        /// <summary>
        /// Follows whichever quad draws the enemy. An ANPC may set up its own quad after spawning, so while this is still
        /// on DFU's billboard it looks again every 20th frame.
        /// </summary>
        void Retarget()
        {
            Transform anpcQuad = transform.Find(AnpcQuadName);
            MeshRenderer wanted = anpcQuad != null ? anpcQuad.GetComponent<MeshRenderer>() : unit.GetComponent<MeshRenderer>();
            if (wanted == null || wanted == target)
                return;
            target = wanted;
            targetMesh = target.GetComponent<MeshFilter>();
            overlay.transform.SetParent(target.transform, false);
            lastTexture = null;
            if (anpcQuad != null)
            {
                Anpc = true;
                // ANPC art is not DFU's class sprite, so a per-enemy mask for that class would not fit it.
                if (CustomMask)
                {
                    bool custom;
                    mask = BloodiedEnemiesMod.Instance.MaskFor(-1, out rows, out custom);
                    Row %= rows;
                    CustomMask = false;
                }
            }
        }

        void LateUpdate()
        {
            if (overlay == null)
                return;
            BloodiedEnemiesMod mod = BloodiedEnemiesMod.Instance;
            DaggerfallEntity e = entity != null ? entity.Entity : null;
            // Moving, held a moment so frame-rate jitter does not stop and start the bob.
            Vector3 position = transform.position;
            float step = MovingSpeed * Time.deltaTime;
            if (step > 0f && (position - lastPosition).sqrMagnitude > step * step)
                movingUntil = Time.time + 0.3f;
            lastPosition = position;
            // Fighting is checked every 20th frame, staggered per enemy; the time since the last check counts when the
            // enemy is fighting at the check. Allies (followers, ANPC companions) also fight whenever DFU sees hostile
            // enemies near the player (an ANPC companion fights with its senses off), and out of battle they get
            // cleaner by game time, so resting and travel clean them too.
            if ((Time.frameCount + checkOffset) % CheckEveryFrames == 0)
            {
                float now = Time.time;
                double gameNow = DaggerfallUnity.Instance.WorldTime.Now.ToSeconds();
                bool ally = e != null && e.Team == MobileTeams.PlayerAlly;
                bool fighting = e != null && e.CurrentHealth > 0 &&
                                (senses != null && senses.Target != null && senses.DetectedTarget || ally && BloodiedEnemiesMod.EnemiesNearPlayer());
                if (fighting || lastCheck < 0f)
                    lastFightGame = gameNow;
                if (lastCheck >= 0f && fighting)
                    CombatSeconds += now - lastCheck;
                else if (lastCheck >= 0f && ally && gameNow - lastFightGame > BloodRules.CleanAfterGameSeconds)
                    CombatSeconds = BloodRules.Clean(CombatSeconds, startDirt, (float)(gameNow - lastCheckGame));
                lastCheck = now;
                lastCheckGame = gameNow;
                if (!Anpc || target == null)
                    Retarget();
            }
            if (target == null || targetMesh == null)
                return;
            Damage = !mod.Blood || !bleeds ? 0f : ForcedDamage >= 0f ? Mathf.Min(ForcedDamage, BloodRules.MaxDamage)
                : e != null ? BloodRules.Damage(e.CurrentHealth, e.MaxHealth) : 0f;
            Dirt = !mod.Dirt ? 0f : ForcedDirt >= 0f ? Mathf.Min(ForcedDirt, BloodRules.MaxDamage)
                : BloodRules.Dirt(startDirt, CombatSeconds);
            Material material = target.sharedMaterial;
            Texture texture = material != null ? material.mainTexture : null;
            // Hidden with the enemy (concealment spells turn its renderer off; an ANPC hides DFU's billboard with
            // forceRenderingOff) and on ghost-shader enemies.
            bool show = (Damage > 0f || Dirt > 0f) && target.enabled && !target.forceRenderingOff &&
                        texture != null && material.shader != mod.GhostShader;
            if (overlay.enabled != show)
                overlay.enabled = show;
            if (!show)
                return;

            // DFU makes a new quad when an enemy changes (Daedra Seducer); otherwise this is the same mesh.
            Mesh mesh = targetMesh.sharedMesh;
            if (overlayMesh.sharedMesh != mesh)
                overlayMesh.sharedMesh = mesh;

            Camera camera = GameManager.Instance.MainCamera;
            int facing = 0;
            float sign = -1f;
            if (camera != null)
            {
                Vector3 dir = camera.transform.position - target.transform.position;
                Vector3 forward = transform.forward;
                facing = BloodRules.Facing(dir.x, dir.z, forward.x, forward.z);
                // Which way the quad's local x runs on screen: DFU's billboard is mirrored, an ANPC quad is not.
                sign = Vector3.Dot(target.transform.right, camera.transform.right) >= 0f ? 1f : -1f;
            }
            Cell = BloodRules.Cell(facing, turn);

            // The quad shows one atlas rect, one imported frame or one sheet cell: that many sprite pixels.
            Vector2 scale = material.mainTextureScale;
            Vector2 offset = material.mainTextureOffset;
            Vector4 st = new Vector4(scale.x, scale.y, offset.x, offset.y);
            Vector4 pixels = lastPixels;
            if (mesh != null)
            {
                mesh.GetUVs(0, uvs);
                if (uvs.Count == 4)
                    pixels = new Vector4(Detail * Mathf.Max(1f, Mathf.Round(Mathf.Abs((uvs[0].x - uvs[1].x) * scale.x) * texture.width)),
                                         Detail * Mathf.Max(1f, Mathf.Round(Mathf.Abs((uvs[0].y - uvs[2].y) * scale.y) * texture.height)), 0f, 0f);
            }

            // Bob: one sprite pixel up and down, a step per animation frame, while walking and always when flying;
            // still enemies keep their wounds at rest.
            Vector2 uv0 = uvs.Count > 0 ? uvs[0] : Vector2.zero;
            if (!flying && Time.time >= movingUntil)
                bobPhase = 0;
            else if (texture != lastTexture || uv0 != lastUv0 || st != lastSt)
                bobPhase++;
            lastUv0 = uv0;
            Bob = BloodRules.Bob(bobPhase) * Detail / Mathf.Max(1f, pixels.y);

            if (texture == lastTexture && Cell == lastCell && Damage == lastDamage && Dirt == lastDirt && pixels == lastPixels &&
                st == lastSt && sign == lastSign && Bob == lastBob)
                return;
            lastBob = Bob;
            lastTexture = texture;
            lastCell = Cell;
            lastDamage = Damage;
            lastDirt = Dirt;
            lastPixels = pixels;
            lastSt = st;
            lastSign = sign;
            block.SetTexture("_MainTex", texture);
            block.SetVector("_MainTex_ST", st);
            block.SetTexture("_Mask", mask);
            block.SetFloat("_Damage", Damage);
            block.SetFloat("_Dirt", Dirt);
            block.SetFloat("_Cell", Cell);
            block.SetFloat("_Row", Row);
            block.SetFloat("_Rows", rows);
            block.SetFloat("_QuadSign", sign);
            block.SetVector("_Pixels", pixels);
            block.SetFloat("_Bob", Bob);
            overlay.SetPropertyBlock(block);
        }
    }
}
