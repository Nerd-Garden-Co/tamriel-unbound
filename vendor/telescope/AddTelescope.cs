using UnityEngine;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using System;
using System.Collections;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.UserInterfaceWindows;
using DaggerfallWorkshop.Game.UserInterface;

namespace DaggerfallWorkshop
{

    public class AddTelescope : MonoBehaviour
    {
        DaggerfallLoot daggerfallLoot;
        Telescope telescope;

        private void Start()
        {
            daggerfallLoot = this.GetComponent<DaggerfallLoot>();
            DaggerfallUI.UIManager.OnWindowChange += AddStock;
        }

        private void AddStock(object sender, EventArgs e)
        {
            var manager = (UserInterfaceManager)sender;

            if (UIWindowFactory.GetWindowType(manager.TopWindow.GetType()) == UIWindowType.Trade)
            {
                if (!daggerfallLoot.Items.Contains(telescope))
                {
                    telescope = new Telescope(DaggerfallWorkshop._startTelescopes.telescopeCost);
                    daggerfallLoot.Items.AddItem(telescope, ItemCollection.AddPosition.DontCare);
                    manager.TopWindow.Update();
                }
            }
        }

    }

}
