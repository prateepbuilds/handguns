using UnityEngine;
using UnityEngine.UI;

namespace ShootAR.Menu {
	[RequireComponent(typeof(Button))]
	public class MuteButton : MonoBehaviour
	{
		[SerializeField] private Material soundOffIcon;
		[SerializeField] private Material soundOnIcon;
		[SerializeField] private MuteBgm bgmButton;
		[SerializeField] private BgmManager bgmManager;

		private Image image;

		public void ToggleSound() {
			Configuration.Instance.SoundMuted =
				!Configuration.Instance.SoundMuted;

			if (Configuration.Instance.SoundMuted) {
				if (AudioListener.volume > 0f)
					Configuration.Instance.Volume = AudioListener.volume;

				AudioListener.volume = 0f;

				if (!Configuration.Instance.BgmMuted && bgmButton != null)
					bgmButton.ToggleMusic();
			}
			else {
				float restoredVolume = Configuration.Instance.Volume > 0f
					? Configuration.Instance.Volume
					: 1f;
				Configuration.Instance.Volume = restoredVolume;
				AudioListener.volume = restoredVolume;

				if (!Configuration.Instance.BgmMuted && bgmManager != null)
					bgmManager.Toggle();
			}

			UpdateIcon();
		}

		private void Start() {
			GetComponent<Button>()?.onClick.AddListener(ToggleSound);
			image = GetComponent<Image>();
			UpdateIcon();
		}

		private void UpdateIcon() {
			if (image != null) {
				image.material = Configuration.Instance.SoundMuted
					? soundOffIcon
					: soundOnIcon;
			}
		}
	}
}
