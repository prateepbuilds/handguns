using UnityEngine;
using UnityEngine.UI;

namespace ShootAR.Menu {
	[RequireComponent(typeof(Button))]
	public class MuteBgm : MonoBehaviour
	{
		[SerializeField] private Material musicOffIcon;
		[SerializeField] private Material musicOnIcon;
		private Image image;

		public void ToggleMusic() {
			Configuration.Instance.BgmMuted = !Configuration.Instance.BgmMuted;
			UpdateIcon();
		}

		public void Start() {
			GetComponent<Button>()?.onClick.AddListener(ToggleMusic);
			image = GetComponent<Image>();
			UpdateIcon();
		}

		private void UpdateIcon() {
			if (image != null) {
				image.material = Configuration.Instance.BgmMuted
					? musicOffIcon
					: musicOnIcon;
			}
		}
	}
}
