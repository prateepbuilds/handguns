using UnityEngine;

namespace ShootAR.Menu {
	public class WaveEditor : MonoBehaviour
	{
		[SerializeField] private GameObject mainPanel;
		[SerializeField] private GameObject subPanel;

		public void OnEnable() {
			mainPanel?.SetActive(true);
			subPanel?.SetActive(false);
		}

		public void NewWave() {
			mainPanel?.SetActive(false);
			subPanel?.SetActive(true);
		}

		public void BackToMain() {
			subPanel?.SetActive(false);
			mainPanel?.SetActive(true);
		}
	}
}
