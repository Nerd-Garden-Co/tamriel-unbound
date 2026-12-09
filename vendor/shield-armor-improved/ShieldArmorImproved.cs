
using ShieldArmorImprovedMod.Items;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.UserInterface;
using DaggerfallWorkshop.Game.UserInterfaceWindows;
using DaggerfallWorkshop.Game.Utility;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using DaggerfallWorkshop.Utility;
using FullSerializer;
using System;
using System.Collections.Generic;
using System.Reflection;
using UnityEngine;

namespace ShieldArmorImprovedMod
{
    public class ShieldArmorImproved : MonoBehaviour
    {
        static Mod mod;

        public static ShieldArmorImproved Instance { get; private set; }

        [Invoke(StateManager.StateTypes.Start, 0)]
        public static void Init(InitParams initParams)
        {
            mod = initParams.Mod;

            var go = new GameObject(mod.Title);
            Instance = go.AddComponent<ShieldArmorImproved>();

            SaveLoadManager.OnLoad += Instance.ShieldArmorImprovedOnLoad;
            DaggerfallUI.Instance.UserInterfaceManager.OnWindowChange += Instance.ShieldArmorImprovedOnWindowChange;
        }

        void Awake()
        {
            mod.IsReady = true;
        }

        void Start()
        {
            Type type = SaveLoadManager.StateManager.GetType();

            Debug.Log("Begin mod init: Shield Armor Improved");
        }

        // Apply new material armor modifiers to all ShieldArmorImproved's shields
        public int ShieldArmorImprovedArmorValue(DaggerfallUnityItem shield)
        {
            int shieldMaterialArmorModifier;

            switch (shield.nativeMaterialValue)
            {
                case (int)ArmorMaterialTypes.Chain:
                    shieldMaterialArmorModifier = 1;
                    break;
                case (int)ArmorMaterialTypes.Iron:
                    shieldMaterialArmorModifier = 2;
                    break;
                case (int)ArmorMaterialTypes.Steel:
                case (int)ArmorMaterialTypes.Silver:
                    shieldMaterialArmorModifier = 3;
                    break;
                case (int)ArmorMaterialTypes.Elven:
                    shieldMaterialArmorModifier = 4;
                    break;
                case (int)ArmorMaterialTypes.Dwarven:
                    shieldMaterialArmorModifier = 5;
                    break;
                case (int)ArmorMaterialTypes.Mithril:
                case (int)ArmorMaterialTypes.Adamantium:
                    shieldMaterialArmorModifier = 6;
                    break;
                case (int)ArmorMaterialTypes.Ebony:
                    shieldMaterialArmorModifier = 7;
                    break;
                case (int)ArmorMaterialTypes.Orcish:
                    shieldMaterialArmorModifier = 8;
                    break;
                case (int)ArmorMaterialTypes.Daedric:
                    shieldMaterialArmorModifier = 9;
                    break;

                default:
                    shieldMaterialArmorModifier = 0;
                    break;
            }

            switch (shield.TemplateIndex)
            {
                case (int)Armor.Buckler:
                    return 1 + shieldMaterialArmorModifier;
                case (int)Armor.Round_Shield:
                    return 2 + shieldMaterialArmorModifier;
                case (int)Armor.Kite_Shield:
                    return 3 + shieldMaterialArmorModifier;
                case (int)Armor.Tower_Shield:
                    return 4 + shieldMaterialArmorModifier;

                default:
                    return 0;
            }
        }

        ItemData_v1 oldShield;

        // This replaces vanilla shields with custom ShieldArmorImproved versions on loading a save.
        public void ShieldArmorImprovedOnLoad(SaveData_v1 saveData)
        {
            PlayerEntity player = GameManager.Instance.PlayerEntity;

            if (player.Items.Count > 0)
            {
                List<DaggerfallUnityItem> inventoryArmor = player.Items.SearchItems(ItemGroups.Armor);

                if (inventoryArmor.Count > 0)
                {
                    for (int i = inventoryArmor.Count - 1; i >= 0; i--)
                    {
                        DaggerfallUnityItem armor = inventoryArmor[i];

                        if (armor.IsShield)
                        {
                            oldShield = armor.GetSaveData();

                            DaggerfallUnityItem newShield;

                            if (armor.TemplateIndex == (int)Armor.Buckler)
                                newShield = new Buckler(oldShield);
                            else if (armor.TemplateIndex == (int)Armor.Round_Shield)
                                newShield = new RoundShield(oldShield);
                            else if (armor.TemplateIndex == (int)Armor.Kite_Shield)
                                newShield = new KiteShield(oldShield);
                            else
                                newShield = new TowerShield(oldShield);

                            ItemEquipTable playerEquipTable = GameManager.Instance.PlayerEntity.ItemEquipTable;
                            bool wasEquipped = false;
                            int oldCondition = armor.currentCondition;

                            if (playerEquipTable.IsEquipped(armor))
                            {
                                player.UpdateEquippedArmorValues(playerEquipTable.UnequipItem(EquipSlots.LeftHand), false);
                                wasEquipped = true;
                            }

                            player.Items.RemoveItem(armor);
                            player.Items.AddItem(newShield, ItemCollection.AddPosition.Front);

                            if (wasEquipped)
                            {
                                playerEquipTable.EquipItem(newShield, true, false);
                                player.UpdateEquippedArmorValues(newShield, true);
                                newShield.currentCondition = oldCondition;
                            }
                        }
                    }
                }
            }

            if (player.WagonItems.Count > 0)
            {
                List<DaggerfallUnityItem> wagonArmor = player.WagonItems.SearchItems(ItemGroups.Armor);

                if (wagonArmor.Count > 0)
                {
                    for (int i = wagonArmor.Count - 1; i >= 0; i--)
                    {
                        DaggerfallUnityItem armor = wagonArmor[i];

                        if (armor.IsShield)
                        {
                            oldShield = armor.GetSaveData();

                            DaggerfallUnityItem newShield;

                            if (armor.TemplateIndex == (int)Armor.Buckler)
                                newShield = new Buckler(oldShield);
                            else if (armor.TemplateIndex == (int)Armor.Round_Shield)
                                newShield = new RoundShield(oldShield);
                            else if (armor.TemplateIndex == (int)Armor.Kite_Shield)
                                newShield = new KiteShield(oldShield);
                            else
                                newShield = new TowerShield(oldShield);

                            player.WagonItems.RemoveItem(armor);
                            player.WagonItems.AddItem(newShield, ItemCollection.AddPosition.Front);
                        }
                    }
                }
            }

            if (player.OtherItems.Count > 0)
            {
                List<DaggerfallUnityItem> armorBeingRepaired = player.OtherItems.SearchItems(ItemGroups.Armor);

                if (armorBeingRepaired.Count > 0)
                {
                    for (int i = armorBeingRepaired.Count - 1; i >= 0; i--)
                    {
                        DaggerfallUnityItem armor = armorBeingRepaired[i];

                        if (armor.IsShield)
                        {
                            oldShield = armor.GetSaveData();

                            DaggerfallUnityItem newShield;

                            if (armor.TemplateIndex == (int)Armor.Buckler)
                                newShield = new Buckler(oldShield);
                            else if (armor.TemplateIndex == (int)Armor.Round_Shield)
                                newShield = new RoundShield(oldShield);
                            else if (armor.TemplateIndex == (int)Armor.Kite_Shield)
                                newShield = new KiteShield(oldShield);
                            else
                                newShield = new TowerShield(oldShield);

                            player.OtherItems.RemoveItem(armor);
                            player.OtherItems.AddItem(newShield, ItemCollection.AddPosition.Front);
                        }
                    }
                }
            }
        }

        // This replaces vanilla shields with custom ShieldArmorImproved versions on window changes.
        public void ShieldArmorImprovedOnWindowChange(object sender, EventArgs args)
        {
            UserInterfaceManager uiManager = sender as UserInterfaceManager;
            DaggerfallTradeWindow tradeWindow = uiManager.TopWindow as DaggerfallTradeWindow;
            DaggerfallInventoryWindow inventoryWindow = uiManager.TopWindow as DaggerfallInventoryWindow;
            PlayerEntity player = GameManager.Instance.PlayerEntity;

            if (tradeWindow != null)
            {
                if (tradeWindow.MerchantItems.Count > 0)
                {
                    List<DaggerfallUnityItem> merchantArmor = tradeWindow.MerchantItems.SearchItems(ItemGroups.Armor);

                    if (merchantArmor.Count > 0)
                    {
                        bool refreshWindow = false;

                        for (int i = merchantArmor.Count - 1; i >= 0; i--)
                        {
                            DaggerfallUnityItem armor = merchantArmor[i];

                            if (armor.IsShield)
                            {
                                oldShield = armor.GetSaveData();

                                DaggerfallUnityItem newShield;

                                if (armor.TemplateIndex == (int)Armor.Buckler)
                                    newShield = new Buckler(oldShield);
                                else if (armor.TemplateIndex == (int)Armor.Round_Shield)
                                    newShield = new RoundShield(oldShield);
                                else if (armor.TemplateIndex == (int)Armor.Kite_Shield)
                                    newShield = new KiteShield(oldShield);
                                else
                                    newShield = new TowerShield(oldShield);

                                tradeWindow.MerchantItems.RemoveItem(armor);
                                tradeWindow.MerchantItems.AddItem(newShield, ItemCollection.AddPosition.Front);

                                if (!refreshWindow)
                                    refreshWindow = true;
                            }
                        }

                        if (refreshWindow)
                            tradeWindow.Refresh();
                    }
                }
            }
            else if (inventoryWindow != null)
            {
                if (inventoryWindow.LootTarget != null)
                {
                    if (inventoryWindow.LootTarget.Items.Count > 0)
                    {
                        List<DaggerfallUnityItem> lootArmor = inventoryWindow.LootTarget.Items.SearchItems(ItemGroups.Armor);

                        if (lootArmor.Count > 0)
                        {
                            bool refreshWindow = false;

                            for (int i = lootArmor.Count - 1; i >= 0; i--)
                            {
                                DaggerfallUnityItem armor = lootArmor[i];

                                if (armor.IsShield)
                                {
                                    oldShield = armor.GetSaveData();

                                    DaggerfallUnityItem newShield;

                                    if (armor.TemplateIndex == (int)Armor.Buckler)
                                        newShield = new Buckler(oldShield);
                                    else if (armor.TemplateIndex == (int)Armor.Round_Shield)
                                        newShield = new RoundShield(oldShield);
                                    else if (armor.TemplateIndex == (int)Armor.Kite_Shield)
                                        newShield = new KiteShield(oldShield);
                                    else
                                        newShield = new TowerShield(oldShield);

                                    inventoryWindow.LootTarget.Items.RemoveItem(armor);
                                    inventoryWindow.LootTarget.Items.AddItem(newShield, ItemCollection.AddPosition.Front);

                                    if (!refreshWindow)
                                        refreshWindow = true;
                                }
                            }

                            if (refreshWindow)
                                inventoryWindow.Refresh();
                        }
                    }
                }
            }
        }
    }
}
