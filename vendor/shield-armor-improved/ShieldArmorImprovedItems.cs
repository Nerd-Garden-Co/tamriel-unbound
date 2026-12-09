
using ShieldArmorImprovedMod;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.Serialization;

namespace ShieldArmorImprovedMod.Items
{
    #region Buckler

    public class Buckler : DaggerfallUnityItem
    {
        // This creates a copy of the vanilla Buckler, except its armor values now depend on new material modifiers.
        public Buckler() : base(ItemGroups.Armor, (int)Armor.Buckler - 102) { }

        public Buckler(ItemData_v1 itemData) : base(itemData) { }

        public override int GetShieldArmorValue()
        {
            return ShieldArmorImproved.Instance.ShieldArmorImprovedArmorValue(this);
        }
    }

    #endregion

    #region Round Shield

    public class RoundShield : DaggerfallUnityItem
    {
        // This creates a copy of the vanilla Round Shield, except its armor values now depend on new material modifiers.
        public RoundShield() : base(ItemGroups.Armor, (int)Armor.Round_Shield - 102) { }

        public RoundShield(ItemData_v1 itemData) : base(itemData) { }

        public override int GetShieldArmorValue()
        {
            return ShieldArmorImproved.Instance.ShieldArmorImprovedArmorValue(this);
        }
    }

    #endregion

    #region Kite Shield

    public class KiteShield : DaggerfallUnityItem
    {
        // This creates a copy of the vanilla Kite Shield, except its armor values now depend on new material modifiers.
        public KiteShield() : base(ItemGroups.Armor, (int)Armor.Kite_Shield - 102) { }

        public KiteShield(ItemData_v1 itemData) : base(itemData) { }

        public override int GetShieldArmorValue()
        {
            return ShieldArmorImproved.Instance.ShieldArmorImprovedArmorValue(this);
        }
    }

    #endregion

    #region Tower Shield

    public class TowerShield : DaggerfallUnityItem
    {
        // This creates a copy of the vanilla Tower Shield, except its armor values now depend on new material modifiers.
        public TowerShield() : base(ItemGroups.Armor, (int)Armor.Tower_Shield - 102) { }

        public TowerShield(ItemData_v1 itemData) : base(itemData) { }

        public override int GetShieldArmorValue()
        {
            return ShieldArmorImproved.Instance.ShieldArmorImprovedArmorValue(this);
        }
    }

    #endregion
}
