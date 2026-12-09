using System;
using UnityEngine;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using DaggerfallWorkshop;


//Daggerfall Unity Playable Pianos Mod
//John Locke
//12 JUN 2023
//Last worked on 12 JUN 2023
//Version 1.0






namespace PlayablePianosMod
{
    [RequireComponent(typeof(DaggerfallAudioSource))]
    public class PlayablePianos : MonoBehaviour
    {

        private static Mod mod;

        public static int pianoScaleCounter = 0;
        public static bool flip = false;

        public static DaggerfallAudioSource audioSource;
        static PlayerEntity playerEntity = GameManager.Instance.PlayerEntity;

        public static AudioClip[] pianoNotes = { null, null, null, null, null, null, null, null };

        [Invoke(StateManager.StateTypes.Start, 0)]
        public static void Init(InitParams initParams)
        {
            mod = initParams.Mod;

            var go = new GameObject(mod.Title);
            go.AddComponent<PlayablePianos>();

            mod.IsReady = true;
        }

        private void Awake()
        {
            //Set Our audio source
            audioSource = GetComponent<DaggerfallAudioSource>();
        }

        private void Start()
        {
            Debug.Log("Init Start: PlayablePianos");

            //Load the audio clips
            LoadAudio();

            //Resister looking at piano custom action
            PlayerActivate.RegisterCustomActivation(mod,41120,PianoClicked);

            Debug.Log("Init Finish: PlayablePianos");
        }

        //Function for custom activation of piano object
        public static void PianoClicked(RaycastHit hit)
        {

            if (pianoScaleCounter > 14)
            {
                pianoScaleCounter = 0;
            }




            //Play current note (0-7)

            //audioSource.AudioSource.PlayOneShot(pianoNotes[pianoScaleCounter], DaggerfallUnity.Settings.SoundVolume);
            if (pianoScaleCounter > 7)
            {
                audioSource.AudioSource.clip = pianoNotes[14 - pianoScaleCounter];
            }
            else
            {
                audioSource.AudioSource.clip = pianoNotes[pianoScaleCounter];
            }
            audioSource.AudioSource.Play();

            //Increment
            pianoScaleCounter++;

            

        }

        public static void LoadAudio()
        {

            ModManager modManager = ModManager.Instance;

            //Get piano note clips
            for (int i = 0; i < 8; i++)
            {
                modManager.TryGetAsset("piano_" + i.ToString(), false, out pianoNotes[i]);
            }
        }


    }

   


}
